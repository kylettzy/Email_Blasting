import { Module, Controller, Get, Post, Body, Param, Request, Res, UseGuards, Injectable, BadGatewayException, BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { TypeOrmModule, InjectRepository } from '@nestjs/typeorm';
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Repository } from 'typeorm';
import { IsArray, ArrayMinSize, ArrayMaxSize, IsIn, IsString, MinLength, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { Response } from 'express';

// Keep legacy Google records intact; new providers use their own table.
@Entity('ai_video_jobs')
export class AiVideoJob {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: number;
  @Column() prompt: string;
  @Column({ default: '' }) operation: string;
  @Column({ default: 'starting' }) status: string;
  @CreateDateColumn() createdAt: Date;
}
@Entity('ai_media_jobs')
export class AiMediaJob {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() userId: number;
  @Column() prompt: string;
  @Column() kind: string;
  @Column() model: string;
  @Column({ default: '' }) statusUrl: string;
  @Column({ default: '' }) resultUrl: string;
  @Column({ default: '' }) mediaUrl: string;
  @Column({ default: '' }) mimeType: string;
  @Column({ default: 'starting' }) status: string;
  @CreateDateColumn() createdAt: Date;
}
class MessageDto {
  @IsIn(['user', 'model']) role: 'user' | 'model';
  @IsString() @MinLength(1) @MaxLength(12000) text: string;
}
class ChatDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => MessageDto) messages: MessageDto[];
}
const mediaTools = ['image', 'video'].map(kind => ({ type: 'function', function: {
  name: `generate_${kind}`, description: `Generate a new ${kind} only when the user asks to create one. Do not use for questions, scripts, instructions or hypothetical requests.`,
  parameters: { type: 'object', properties: { prompt: { type: 'string', description: 'Complete visual description incorporating relevant conversation context, maximum 6000 characters.' } }, required: ['prompt'], additionalProperties: false },
} }));

@Injectable()
export class AiService {
  constructor(private config: ConfigService, @InjectRepository(AiMediaJob) private jobs: Repository<AiMediaJob>) {}
  ollamaModel() { return this.config.get<string>('OLLAMA_MODEL')?.trim(); }
  ollamaUrl() { return (this.config.get<string>('OLLAMA_BASE_URL') || 'http://127.0.0.1:11434').replace(/\/$/, ''); }
  comfyUrl() { return (this.config.get<string>('COMFYUI_URL') || 'http://127.0.0.1:8188').replace(/\/$/, ''); }
  comfyConfigured() { return Boolean(this.config.get<string>('COMFYUI_URL')?.trim()); }
  status() {
    const ollama = Boolean(this.ollamaModel());
    const deepseek = Boolean(this.config.get<string>('DEEPSEEK_API_KEY')?.trim());
    const fal = Boolean(this.config.get<string>('FAL_KEY')?.trim());
    const comfy = this.comfyConfigured();
    return { chatConfigured: ollama || deepseek, mediaConfigured: fal || comfy, chatProvider: ollama ? 'Ollama (local)' : deepseek ? 'DeepSeek (cloud)' : 'Not configured', mediaProvider: comfy ? 'ComfyUI + AnimateDiff (local)' : fal ? 'fal.ai' : 'Not configured', chatModel: ollama ? this.ollamaModel() : this.config.get<string>('DEEPSEEK_MODEL') || 'deepseek-flash', imageModel: 'FLUX.1 Schnell', videoModel: comfy ? 'AnimateDiff SD 1.5' : 'Wan 2.2 Turbo' };
  }
  key(name: string) {
    const key = this.config.get<string>(name)?.trim();
    if (!key) throw new ServiceUnavailableException(`Add ${name} to backend/.env and restart the backend.`);
    return key;
  }
  async call(url: string, provider: 'DeepSeek' | 'fal', body?: unknown) {
    const authorization = provider === 'DeepSeek' ? `Bearer ${this.key('DEEPSEEK_API_KEY')}` : `Key ${this.key('FAL_KEY')}`;
    let response: globalThis.Response;
    try { response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: authorization, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, redirect: 'error', signal: AbortSignal.timeout(120000) }); }
    catch { throw new BadGatewayException(`${provider} did not respond. Check your provider usage before retrying; the request may have been processed.`); }
    if (!response.ok) throw new BadGatewayException(`${provider}: ${response.status === 429 ? 'quota or rate limit reached' : response.status === 401 || response.status === 403 ? 'API key or model access rejected' : 'request failed; check credits, model access and prompt restrictions'}.`);
    try { return await response.json() as any; } catch { throw new BadGatewayException(`${provider} returned an unreadable response.`); }
  }
  async chat(messages: MessageDto[], userId: number) {
    const latest = messages[messages.length - 1];
    if (latest.role !== 'user') throw new BadRequestException('The last message must be from you.');
    // Explicit commands remain available when only a media key has been configured.
    const command = latest.text.match(/^\/(image|video)\s+([\s\S]+)$/i);
    if (command) return { text: 'Generation submitted.', job: await this.startMedia(command[1].toLowerCase(), command[2], userId) };
    const system = [
      'You are the AI assistant for Visible Technologies International Corporation (VTIC), operating in the IT Solutions workspace at sys.vtic.ph.',
      'Keep every answer aligned with VTIC IT Solutions: business software, web and mobile systems, cloud and infrastructure services, cybersecurity, automation, data and AI, systems integration, and practical technical support.',
      'Prioritize secure, maintainable, cost-aware recommendations for Philippine businesses. When useful, turn ideas into implementation steps, requirements, timelines, or campaign copy for VTIC services.',
      'Do not claim that VTIC provides a product, integration, certification, price, SLA, or capability unless the user supplied it or it is explicitly configured in the application. Ask for missing project details when they materially affect the answer.',
      'Use a professional, clear, helpful tone. Avoid unrelated marketing advice unless it supports an IT Solutions goal.',
      'When the user explicitly requests a picture or video, use the configured media provider; if it is unavailable, explain the exact setup needed. Use conversation context, be concise, and do not invent facts.',
    ].join(' ');
    const chatMessages = [{ role: 'system', content: system }, ...messages.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text }))];
    let message: any;
    if (this.ollamaModel()) {
      const response = await fetch(`${this.ollamaUrl()}/api/chat`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: this.ollamaModel(), messages: chatMessages, stream: false }),
        signal: AbortSignal.timeout(120000),
      }).catch(() => null);
      if (!response?.ok) throw new BadGatewayException('Ollama is not reachable. Start Ollama and make sure the configured model is installed.');
      const data = await response.json() as any;
      message = { content: data.message?.content };
    } else {
      const data = await this.call('https://api.deepseek.com/chat/completions', 'DeepSeek', {
        model: this.status().chatModel, thinking: { type: 'disabled' }, max_tokens: 4096,
        messages: chatMessages,
      });
      message = data.choices?.[0]?.message;
    }
    if (message?.tool_calls?.length) {
      if (message.tool_calls.length !== 1) throw new BadGatewayException('Please request one picture or video at a time.');
      const tool = message.tool_calls[0].function;
      if (!['generate_image', 'generate_video'].includes(tool?.name)) throw new BadGatewayException('Unsupported AI action.');
      let args: any;
      try { args = JSON.parse(tool.arguments); } catch { throw new BadGatewayException('The AI returned an invalid generation request.'); }
      return { text: 'Generation submitted.', job: await this.startMedia(tool.name.replace('generate_', ''), args.prompt, userId) };
    }
    if (typeof message?.content !== 'string' || !message.content.trim()) throw new BadGatewayException('DeepSeek returned no text.');
    return { text: message.content };
  }
  queueUrl(value: string) {
    let url: URL;
    try { url = new URL(value); } catch { throw new BadGatewayException('Invalid fal queue URL.'); }
    if (url.protocol !== 'https:' || url.hostname !== 'queue.fal.run' || url.port || url.username || url.password || !url.pathname.startsWith('/fal-ai/')) throw new BadGatewayException('Unexpected fal queue URL.');
    return url.href;
  }
  mediaUrl(value: string) {
    let url: URL;
    try { url = new URL(value); } catch { throw new BadGatewayException('Invalid media URL.'); }
    if (url.protocol !== 'https:' || url.port || url.username || url.password || !(url.hostname === 'fal.media' || url.hostname.endsWith('.fal.media') || (url.hostname === 'storage.googleapis.com' && url.pathname.startsWith('/falserverless/')))) throw new BadGatewayException('Unexpected media download URL.');
    return url.href;
  }
  async startMedia(kind: string, prompt: string, userId: number) {
    if (!['image', 'video'].includes(kind) || typeof prompt !== 'string' || !prompt.trim() || prompt.length > 6000) throw new BadRequestException('Provide an image or video description of 1–6000 characters.');
    if (kind === 'video' && this.comfyConfigured()) return this.startComfyVideo(prompt, userId);
    this.key('FAL_KEY');
    const model = kind === 'image' ? 'fal-ai/flux/schnell' : 'fal-ai/wan/v2.2-a14b/text-to-video/turbo';
    const job = await this.jobs.save(this.jobs.create({ kind, prompt, userId, model }));
    try {
      const data = await this.call(`https://queue.fal.run/${model}`, 'fal', kind === 'image' ? { prompt, num_images: 1, output_format: 'jpeg', enable_safety_checker: true } : { prompt, resolution: '480p', aspect_ratio: '16:9', enable_safety_checker: true, enable_output_safety_checker: true });
      job.statusUrl = this.queueUrl(data.status_url); job.resultUrl = this.queueUrl(data.response_url); job.status = 'processing';
      await this.jobs.save(job);
      return this.publicJob(job);
    } catch (error) { job.status = 'unknown'; await this.jobs.save(job); throw error; }
  }
  async startComfyVideo(prompt: string, userId: number) {
    const workflow = {
      '1': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'DreamShaper_8_pruned.safetensors' } },
      '2': { class_type: 'ADE_AnimateDiffLoaderGen1', inputs: { model: ['1', 0], model_name: 'mm_sd_v15_v2.ckpt', beta_schedule: 'autoselect' } },
      '3': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['1', 1] } },
      '4': { class_type: 'CLIPTextEncode', inputs: { text: 'blurry, low quality, distorted, watermark, text', clip: ['1', 1] } },
      '5': { class_type: 'EmptyLatentImage', inputs: { width: 512, height: 288, batch_size: 16 } },
      '6': { class_type: 'KSampler', inputs: { model: ['2', 0], seed: Math.floor(Math.random() * 2147483647), steps: 8, cfg: 7, sampler_name: 'euler_ancestral', scheduler: 'normal', positive: ['3', 0], negative: ['4', 0], latent_image: ['5', 0], denoise: 1 } },
      '7': { class_type: 'VAEDecode', inputs: { samples: ['6', 0], vae: ['1', 2] } },
      '8': { class_type: 'VHS_VideoCombine', inputs: { images: ['7', 0], frame_rate: 8, loop_count: 0, filename_prefix: 'VisibleMarketing', format: 'video/h264-mp4', pingpong: false, save_output: true } },
    };
    const response = await fetch(`${this.comfyUrl()}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: workflow }), signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (!response?.ok) throw new BadGatewayException('ComfyUI is not reachable. Start the local ComfyUI server and try again.');
    const data = await response.json() as any;
    if (!data.prompt_id) throw new BadGatewayException('ComfyUI did not accept the video workflow.');
    const job = await this.jobs.save(this.jobs.create({ kind: 'video', prompt, userId, model: 'AnimateDiff SD 1.5', statusUrl: `comfy://${data.prompt_id}`, status: 'processing' }));
    return this.publicJob(job);
  }
  publicJob({ id, prompt, kind, status, createdAt }: AiMediaJob) { return { id, prompt, kind, status, createdAt }; }
  async owned(id: string, userId: number) {
    const job = await this.jobs.findOne({ where: { id, userId } });
    if (!job) throw new NotFoundException('Media job not found.');
    return job;
  }
  async mediaState(id: string, userId: number) {
    const job = await this.owned(id, userId);
    if (job.status === 'ready') return { ...this.publicJob(job), done: true, ready: true };
    if (job.status === 'failed') return { ...this.publicJob(job), done: true, ready: false, error: 'Generation failed or was filtered by the provider.' };
    if (!job.statusUrl) return { ...this.publicJob(job), done: true, ready: false, error: 'Submission outcome is unknown. Check fal usage before submitting again.' };
    if (job.statusUrl.startsWith('comfy://')) return this.comfyMediaState(job);
    const state = await this.call(this.queueUrl(job.statusUrl), 'fal');
    if (state.status !== 'COMPLETED') {
      if (!['IN_QUEUE', 'IN_PROGRESS'].includes(state.status)) throw new BadGatewayException('Unexpected fal job status.');
      return { ...this.publicJob(job), done: false, ready: false };
    }
    const result = await this.call(this.queueUrl(job.resultUrl), 'fal');
    const media = job.kind === 'image' ? result.images?.[0] : result.video;
    if (!media?.url || result.has_nsfw_concepts?.[0]) {
      job.status = 'failed'; await this.jobs.save(job);
      return { ...this.publicJob(job), done: true, ready: false, error: 'No media returned; generation failed or was filtered.' };
    }
    job.mediaUrl = this.mediaUrl(media.url); job.mimeType = job.kind === 'image' ? 'image/jpeg' : 'video/mp4'; job.status = 'ready';
    await this.jobs.save(job);
    return { ...this.publicJob(job), done: true, ready: true };
  }
  async comfyMediaState(job: AiMediaJob) {
    const promptId = job.statusUrl.slice('comfy://'.length);
    let response: globalThis.Response;
    try { response = await fetch(`${this.comfyUrl()}/history/${encodeURIComponent(promptId)}`, { signal: AbortSignal.timeout(30000) }); } catch { throw new BadGatewayException('ComfyUI did not respond while checking the video.'); }
    if (!response.ok) throw new BadGatewayException('ComfyUI could not read the video job.');
    const history = await response.json() as any;
    const record = history[promptId];
    if (!record) return { ...this.publicJob(job), done: false, ready: false };
    if (record.status?.status_str === 'error' || record.status?.status_str === 'not found') { job.status = 'failed'; await this.jobs.save(job); return { ...this.publicJob(job), done: true, ready: false, error: 'ComfyUI failed to generate the video.' }; }
    const outputs = Object.values(record.outputs || {}) as any[];
    const video = outputs.flatMap(output => output.gifs || output.videos || []).find((item: any) => item.filename);
    if (!video) return { ...this.publicJob(job), done: false, ready: false };
    job.mediaUrl = `${this.comfyUrl()}/view?filename=${encodeURIComponent(video.filename)}&subfolder=${encodeURIComponent(video.subfolder || '')}&type=${encodeURIComponent(video.type || 'output')}`;
    job.mimeType = 'video/mp4'; job.status = 'ready'; await this.jobs.save(job);
    return { ...this.publicJob(job), done: true, ready: true };
  }
  async download(id: string, userId: number) {
    const state = await this.mediaState(id, userId);
    if (!state.ready) throw new BadRequestException(('error' in state && state.error) || 'Media is still processing.');
    const job = await this.owned(id, userId);
    let response: globalThis.Response;
    const mediaUrl = job.mediaUrl.startsWith(this.comfyUrl()) ? job.mediaUrl : this.mediaUrl(job.mediaUrl);
    try { response = await fetch(mediaUrl, { redirect: 'error', signal: AbortSignal.timeout(120000) }); }
    catch { throw new BadGatewayException('Media download failed. Try opening the saved job again.'); }
    if (!response.ok || !response.body) throw new BadGatewayException('Media could not be downloaded; the provider may have expired it.');
    const reader = response.body.getReader(); const chunks: Buffer[] = []; let size = 0;
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > 100 * 1024 * 1024) { await reader.cancel(); throw new BadGatewayException('Media exceeds the 100 MB download limit.'); } chunks.push(Buffer.from(part.value)); }
    return { bytes: Buffer.concat(chunks), mimeType: job.mimeType };
  }
  async list(userId: number) { return (await this.jobs.find({ where: { userId }, order: { createdAt: 'DESC' }, take: 30 })).map(job => this.publicJob(job)); }
}
@UseGuards(AuthGuard('jwt'))
@Controller('ai')
export class AiController {
  constructor(private ai: AiService) {}
  @Get('status') status() { return this.ai.status(); }
  @Post('chat') chat(@Body() dto: ChatDto, @Request() req) { return this.ai.chat(dto.messages, req.user.userId); }
  @Get('jobs') list(@Request() req) { return this.ai.list(req.user.userId); }
  @Get('jobs/:id') state(@Param('id') id: string, @Request() req) { return this.ai.mediaState(id, req.user.userId); }
  @Post('jobs/:id/retry') async retry(@Param('id') id: string, @Request() req) { const job = await this.ai.owned(id, req.user.userId); return this.ai.startMedia(job.kind, job.prompt, req.user.userId); }
  @Get('jobs/:id/file') async file(@Param('id') id: string, @Request() req, @Res() res: Response) { const { bytes, mimeType } = await this.ai.download(id, req.user.userId); res.set({ 'Content-Type': mimeType, 'Cache-Control': 'no-store' }).send(bytes); }
}
@Module({ imports: [TypeOrmModule.forFeature([AiVideoJob, AiMediaJob])], controllers: [AiController], providers: [AiService] })
export class AiModule {}
