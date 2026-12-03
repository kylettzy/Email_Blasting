const TestimonialsSection: React.FC = () => {
  const testimonials = [
    {
      id: 1,
      name: 'Sarah Chen',
      title: 'Marketing Director',
      company: 'TechStartup Inc.',
      rating: 5,
      content: 'This platform transformed our email marketing. We saw a 40% increase in open rates and 25% more conversions in just 2 months.',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-1.2.1&auto=format&fit=crop&w=150&q=80'
    },
    {
      id: 2,
      name: 'Marcus Rodriguez',
      title: 'Founder & CEO',
      company: 'GrowthHack Labs',
      rating: 5,
      content: 'The automation features saved us countless hours. Our team now focuses on strategy while the platform handles personalized follow-ups.',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-1.2.1&auto=format&fit=crop&w=150&q=80'
    },
    {
      id: 3,
      name: 'Priya Desai',
      title: 'Head of Marketing',
      company: 'BloomCommerce',
      rating: 4,
      content: 'Excellent deliverability and analytics. We finally understand what works and can scale our campaigns confidently.',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?ixlib=rb-1.2.1&auto=format&fit=crop&w=150&q=80'
    },
    {
      id: 4,
      name: 'David Kim',
      title: 'VP of Marketing',
      company: 'ScaleUp Solutions',
      rating: 5,
      content: 'The analytics dashboard is incredibly detailed. We can track every click, open, and conversion in real-time.',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-1.2.1&auto=format&fit=crop&w=150&q=80'
    }
  ];

  return (
    <section className="py-20 bg-gray-50">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 1440 320%22><path fill=%22%23ffffff%22 fill-opacity=%220.05%22 d=%22M0,224L48,229.3C96,235,192,256,288,240C384,224,480,181,576,181.3C672,181,768,224,864,234.7C960,245,1056,224,1152,181.3C1248,139,1344,96,1440,75L1440,320L1344,320L1248,320L1152,320L1056,320L960,320L864,320L768,320L672,320L576,320L480,320L384,320L288,320L192,320L96,320L0,320Z%22/%20</svg>')]"></div>
        </div>
        <div className="relative py-20 md:py-24 lg:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-12 text-center">
            What Our Customers Say
          </h2>
          <p className="text-lg text-gray-600 mb-16 max-w-2xl mx-auto">
            Real results from businesses that trust our platform
          </p>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {testimonials.map(testimonial => (
              <div key={testimonial.id} className="bg-white rounded-2xl border border-gray-100 hover:border-indigo-200 hover:shadow-xl transition-all duration-300 p-8">
                <div className="flex items-start space-x-5 mb-5">
                  <img
                    src={testimonial.avatar}
                    alt={`${testimonial.name} avatar`}
                    className="w-14 h-14 rounded-full object-cover border-2 border-indigo-100"
                  />
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-1">
                      {testimonial.name}
                    </h3>
                    <p className="text-sm text-gray-500 mb-2">
                      {testimonial.title} at {testimonial.company}
                    </p>
                    <div className="flex space-x-1">
                      {[1, 2, 3, 4, 5].map(star => (
                        <span key={star} className="text-yellow-400">
                          {star <= testimonial.rating ? '★' : '☆'}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-gray-700 leading-relaxed italic">
                  "{testimonial.content}"
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default TestimonialsSection;
