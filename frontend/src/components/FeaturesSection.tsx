const FeaturesSection: React.FC = () => {
  const features = [
    {
      icon: '🎯',
      title: 'Personalized Campaigns',
      description: 'Automatically insert recipient names, company info, and custom fields to make every email feel personally crafted.',
      bg: 'bg-indigo-50',
      border: 'border-indigo-200',
      iconBg: 'bg-indigo-100',
      iconColor: 'text-indigo-600'
    },
    {
      icon: '⚡',
      title: 'Smart Automation',
      description: 'Create email sequences that trigger based on user behavior, time delays, or specific actions to nurture leads automatically.',
      bg: 'bg-purple-50',
      border: 'border-purple-200',
      iconBg: 'bg-purple-100',
      iconColor: 'text-purple-600'
    },
    {
      icon: '📊',
      title: 'Advanced Analytics',
      description: 'Track opens, clicks, conversions, and revenue in real-time with detailed reports that help you optimize your campaigns.',
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      iconBg: 'bg-emerald-100',
      iconColor: 'text-emerald-600'
    },
    {
      icon: '🛡️',
      title: 'Compliance Built-In',
      description: 'Automatically handle unsubscribe requests, manage consent, and ensure your campaigns comply with GDPR, CAN-SPAM, and other regulations.',
      bg: 'bg-rose-50',
      border: 'border-rose-200',
      iconBg: 'bg-rose-100',
      iconColor: 'text-rose-600'
    },
    {
      icon: '👥',
      title: 'Contact Management',
      description: 'Import, segment, and organize your contacts with tags, custom fields, and behavioral tracking for targeted messaging.',
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      iconBg: 'bg-blue-100',
      iconColor: 'text-blue-600'
    },
    {
      icon: '🔧',
      title: 'Flexible Integrations',
      description: 'Connect with your existing tools like CRM, e-commerce platforms, and analytics services through our API and native integrations.',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      iconBg: 'bg-amber-100',
      iconColor: 'text-amber-600'
    }
  ];

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">
          Powerful Features for Effective Email Marketing
        </h2>
        <p className="text-lg text-gray-600 mb-16 max-w-2xl mx-auto">
          Everything you need to create, send, and optimize email campaigns that convert
        </p>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature, index) => (
            <div key={index} className={`${feature.bg} p-8 rounded-xl border ${feature.border} hover:shadow-lg hover:-translate-y-1 transition-all duration-300`}>
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-lg ${feature.iconBg}">
                <span className={`${feature.iconColor} text-2xl`}>{feature.icon}</span>
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-4">
                {feature.title}
              </h3>
              <p className="text-gray-600 leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;