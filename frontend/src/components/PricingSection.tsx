import { Link } from 'react-router-dom';
const PricingSection: React.FC = () => {
  const plans = [
    {
      name: 'Starter',
      price: 29,
      priceId: 'starter',
      features: [
        'Up to 1,000 contacts',
        'Unlimited emails',
        'Basic automation',
        'Email templates',
        'Standard support'
      ],
      popular: false,
    },
    {
      name: 'Professional',
      price: 79,
      priceId: 'professional',
      features: [
        'Up to 10,000 contacts',
        'Unlimited emails',
        'Advanced automation',
        'A/B testing',
        'Landing pages',
        'Priority support'
      ],
      popular: true,
    },
    {
      name: 'Enterprise',
      price: 199,
      priceId: 'enterprise',
      features: [
        'Unlimited contacts',
        'Unlimited emails',
        'Custom automation',
        'Multivariate testing',
        'API access',
        'Dedicated account manager',
        '24/7 premium support'
      ],
      popular: false,
    }
  ];

  return (
    <section className="py-20 bg-white">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1440 320%22><path fill=%22%23ffffff%22 fill-opacity=%220.03%22 d=%22M0,224L48,229.3C96,235,192,256,288,240C384,224,480,181,576,181.3C672,181,768,224,864,234.7C960,245,1056,224,1152,181.3C1248,139,1344,96,1440,75L1440,320L1344,320L1248,320L1152,320L1056,320L960,320L864,320L768,320L672,320L576,320L480,320L384,320L288,320L192,320L96,320L0,320Z%22/%20</svg>')]"></div>
        </div>
        <div className="relative py-20 md:py-24 lg:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">
            Choose Your Plan
          </h2>
          <p className="text-lg text-gray-600 mb-16 max-w-2xl mx-auto">
            Simple, transparent pricing that grows with your business. All plans include
            unlimited sends and access to all core features.
          </p>
          <div className="grid gap-8 sm:grid-cols-1 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.priceId}
                className={`group relative flex flex-col items-center p-8 border rounded-2xl
                  ${plan.popular ? 'border-indigo-600 bg-indigo-50/50' : 'border-gray-200'}
                  hover:shadow-xl hover:-translate-y-1 transition-all duration-300`}
              >
                {plan.popular && (
                  <div className="absolute top-0 left-0 bg-indigo-600 text-white px-3 py-1 text-xs font-medium">
                    Most Popular
                  </div>
                )}
                <div className="flex items-center justify-center mb-6">
                  <div className="relative h-12 w-12 bg-indigo-600/10 flex items-center justify-center rounded-full">
                    <span className="text-indigo-600 text-lg font-semibold">{plan.popular ? '🏆' : '📦'}</span>
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-4">{plan.name}</h3>
                <p className="mt-2 text-3xl font-bold text-indigo-600">
                  ${plan.price}<span className="text-lg font-medium">/mo</span>
                </p>
                <p className="mt-4 text-sm text-gray-500 mb-6">
                  Best for growing businesses
                </p>
                <ul className="mt-6 space-y-4 text-left w-full">
                  {plan.features.map((feature, index) => (
                    <li key={index} className="flex items-start space-x-3 text-gray-600">
                      <svg className="mt-0.5 h-4 w-4 text-indigo-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link to="/register" className="mt-8 w-full flex items-center justify-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-all duration-200 transform hover:-translate-y-1 shadow-lg shadow-indigo-500/20">
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PricingSection;
