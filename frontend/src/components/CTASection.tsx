import { Link } from 'react-router-dom';
const CTASection: React.FC = () => {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-600 to-indigo-700"></div>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1440 320%22><path fill=%22%23ffffff%22 fill-opacity=%220.05%22 d=%22M0,224L48,229.3C96,235,192,256,288,240C384,224,480,181,576,181.3C672,181,768,224,864,234.7C960,245,1056,224,1152,181.3C1248,139,1344,96,1440,75L1440,320L1344,320L1248,320L1152,320L1056,320L960,320L864,320L768,320L672,320L576,320L480,320L384,320L288,320L192,320L96,320L0,320Z%22/%20</svg>')]"></div>
      </div>
      <div className="relative py-24 md:py-28 lg:py-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl font-bold text-white mb-6 bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 to-indigo-100">
          Ready to transform your email marketing?
        </h2>
        <p className="text-xl text-indigo-100 mb-10 max-w-2xl mx-auto leading-relaxed">
          Join thousands of businesses using our platform to grow their audience
          and revenue through personalized, automated email campaigns.
        </p>
        <div className="flex flex-col md:flex-row gap-6 justify-center">
          <Link to="/register" className="px-8 py-3 bg-white text-indigo-600 font-medium rounded-md hover:bg-indigo-50 hover:text-white transition-all duration-200 transform hover:-translate-y-1 shadow-lg shadow-indigo-500/20">
            Get Started Free
          </Link>
          <Link to="/register" className="px-8 py-3 border border-white text-white font-medium rounded-md hover:bg-white/20 hover:text-indigo-50 transition-all duration-200 transform hover:-translate-y-1">
            Create an Account
          </Link>
        </div>
        <div className="mt-10 text-sm text-indigo-100">
          No credit card required • 14-day free trial
        </div>
      </div>
    </section>
  );
};

export default CTASection;
