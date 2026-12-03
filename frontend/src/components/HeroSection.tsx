import { Link } from 'react-router-dom';

const HeroSection: React.FC = () => {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-indigo-100/70"></div>
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1440 320%22><path fill=%22%23ffffff%22 fill-opacity=%220.1%22 d=%22M0,160L48,173.3C96,187,192,213,288,229.3C384,246,480,251,576,245.3C672,240,768,224,864,202.7C960,181,1056,155,1152,128C1248,101,1344,75,1440,48L1440,320L1344,320L1248,320L1152,320L1056,320L960,320L864,320L768,320L672,320L576,320L480,320L384,320L288,320L192,320L96,320L0,320Z%22/%20</svg>')]"></div>
      </div>
      <div className="relative py-24 md:py-28 lg:py-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h1 className="text-5xl font-bold text-indigo-900 mb-6 bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-indigo-400">
          Smarter Email Marketing<br/><span className="block text-indigo-500 text-3xl mt-2">More Personal. More Effective.</span>
        </h1>
        <p className="text-lg text-indigo-600 mb-10 max-w-2xl mx-auto leading-relaxed">
          Automate personalized email campaigns and manage customer communication
          from one powerful platform designed for growing businesses.
        </p>
        <div className="flex flex-col md:flex-row gap-6 justify-center">
          <Link to="/register" className="px-8 py-3 bg-indigo-600 text-white font-medium rounded-md hover:bg-indigo-700 transition-all duration-200 transform hover:-translate-y-1 shadow-lg shadow-indigo-500/20">
            Get Started Free
          </Link>
          <Link to="/login" className="px-8 py-3 border border-indigo-600 text-indigo-600 font-medium rounded-md hover:bg-indigo-50 hover:text-white transition-all duration-200 transform hover:-translate-y-1 shadow-sm">
            Log In
          </Link>
        </div>
        <div className="mt-10 text-sm text-indigo-400">
          No credit card required • Cancel anytime
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
