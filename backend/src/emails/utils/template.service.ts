import { Injectable } from '@nestjs/common';

@Injectable()
export class TemplateService {
  private readonly aliases: Record<string, string> = {
    firstname: 'firstName',
    lastname: 'lastName',
    email: 'email',
    phone: 'phone',
    company: 'company',
    position: 'position',
  };

  private escape(value: unknown): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  renderMarkdownBold(content: string): string {
    if (!content) return content;
    return content.replace(/\*\*([^*\r\n][\s\S]*?[^*\r\n])\*\*/g, '<strong>$1</strong>');
  }

  /**
   * Replace template variables in content with actual values from contact data
   * @param content The email content with template variables like {{firstName}}
   * @param contact The contact object containing the data to replace variables with
   * @returns The personalized content with variables replaced
   */
  personalize(content: string, contact: any): string {
    if (!content) return content;

    const values: Record<string, unknown> = {};
    for (const [alias, property] of Object.entries(this.aliases)) values[alias] = contact?.[property];

    if (contact.customFields) {
      try {
        const customFields = typeof contact.customFields === 'string'
          ? JSON.parse(contact.customFields)
          : contact.customFields;

        if (customFields && typeof customFields === 'object') {
          for (const [key, value] of Object.entries(customFields)) values[key.toLowerCase().replace(/[\s_-]/g, '')] = value;
        }
      } catch (error) {
        // If customFields is not valid JSON, skip custom field replacement
        console.warn('Failed to parse customFields as JSON:', error);
      }
    }

    const personalizedContent = content.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, rawKey: string) => {
      const key = rawKey.toLowerCase().replace(/[\s_-]/g, '');
      return Object.prototype.hasOwnProperty.call(values, key) ? this.escape(values[key]) : '';
    });

    return this.renderMarkdownBold(personalizedContent);
  }

  /**
   * Replace template variables for SMS without HTML escaping or markdown formatting
   */
  personalizePlainText(content: string, contact: any): string {
    if (!content) return '';

    const values: Record<string, unknown> = {};
    for (const [alias, property] of Object.entries(this.aliases)) values[alias] = contact?.[property];

    if (contact.customFields) {
      try {
        const customFields = typeof contact.customFields === 'string'
          ? JSON.parse(contact.customFields)
          : contact.customFields;

        if (customFields && typeof customFields === 'object') {
          for (const [key, value] of Object.entries(customFields)) values[key.toLowerCase().replace(/[\s_-]/g, '')] = value;
        }
      } catch (error) {
        console.warn('Failed to parse customFields as JSON:', error);
      }
    }

    return content.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_match, rawKey: string) => {
      const key = rawKey.toLowerCase().replace(/[\s_-]/g, '');
      return Object.prototype.hasOwnProperty.call(values, key) ? String(values[key] ?? '').trim() : '';
    }).trim();
  }

  /**
   * Calculate SMS character count, encoding, and segments
   */
  calculateSmsSegments(text: string): { chars: number; segments: number; maxCharsPerSegment: number; isUnicode: boolean } {
    if (!text) return { chars: 0, segments: 0, maxCharsPerSegment: 160, isUnicode: false };
    // Check for characters outside standard GSM 7-bit alphabet
    const gsmRegex = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ\x1B\x0C^{}\\[~\]|€ÆæßÉ !"#%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà]*$/;
    const isUnicode = !gsmRegex.test(text);
    const chars = text.length;

    if (!isUnicode) {
      const maxCharsPerSegment = chars <= 160 ? 160 : 153;
      const segments = Math.ceil(chars / maxCharsPerSegment) || 1;
      return { chars, segments, maxCharsPerSegment, isUnicode };
    } else {
      const maxCharsPerSegment = chars <= 70 ? 70 : 67;
      const segments = Math.ceil(chars / maxCharsPerSegment) || 1;
      return { chars, segments, maxCharsPerSegment, isUnicode };
    }
  }

  /**
   * Extract all template variables from content
   * @param content The email content to analyze
   * @returns Array of unique template variable names found in the content
   */
  extractVariables(content: string): string[] {
    if (!content) return [];

    const variableRegex = /\{\{([^}]+)\}\}/g;
    const variables = [];
    let match;

    while ((match = variableRegex.exec(content)) !== null) {
      variables.push(match[1].trim());
    }

    // Return unique variables only
    return [...new Set(variables)];
  }
}
