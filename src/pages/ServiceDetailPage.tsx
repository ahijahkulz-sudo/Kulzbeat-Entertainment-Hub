import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useSiteData } from '../contexts/SiteDataContext';

export const ServiceDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { services } = useSiteData();

  const service = services.find((s) => s.slug === slug);

  if (!service) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-3">
          Service Not Found
        </h1>
        <Link
          to="/services"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl fluent-btn-primary text-sm font-semibold min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Services
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      <Link
        to="/services"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] dark:text-slate-400 hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        All Studio Services
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6">
          <div className="aspect-video rounded-2xl overflow-hidden fluent-card bg-[#1C1C1C]">
            <ArtworkImage
              src={service.imageUrl}
              alt={service.title}
              title={service.title}
            />
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-center gap-3 text-xs text-[#64748B] dark:text-slate-400">
            <span>{service.group}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#0078D4] dark:text-[#50B0F0] font-semibold">
              {service.pricingMode === 'fixed' && service.priceLabel
                ? service.priceLabel
                : 'Quotation-Based Pricing'}
            </span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
            {service.title}
          </h1>

          <p className="text-base text-[#475569] dark:text-slate-300 leading-relaxed">
            {service.description}
          </p>

          <div className="rounded-2xl fluent-card p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-3">
              What You Receive
            </h2>
            <ul className="space-y-2.5">
              {service.deliverables.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            to={`/book?type=${encodeURIComponent(service.title)}`}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl fluent-btn-primary font-semibold text-sm min-h-[44px]"
          >
            <span>Book {service.title}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};
