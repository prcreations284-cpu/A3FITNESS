import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Timer,
  X,
  Youtube,
  Facebook,
} from 'lucide-react';
import type { BlogPost, MembershipPlan, PromoScreenConfig, WebsiteContent } from '../shared/types';
import { buildWhatsAppJoinUrl, formatINR } from '../shared/calculations';
import { buildFaqItems } from '../shared/seo';
import { apiRequest } from '../client/api';
import { PromoScreen } from './PromoScreen';
import { btnPrimaryClass, btnSecondaryClass, btnWhiteClass, Field, inputClass, SafeImage } from './ui';

interface PublicTrainer {
  id: string;
  fullName: string;
  photoUrl: string;
  specialisation: string;
  notes: string;
}

export function PublicWebsite({
  website,
  plans,
  trainers,
  blogs = [],
  onOpenBlog,
  onOpenAuth,
  previewBanner,
}: {
  website: WebsiteContent;
  plans: MembershipPlan[];
  trainers: PublicTrainer[];
  blogs?: BlogPost[];
  onOpenBlog?: (post: BlogPost) => void;
  onOpenAuth: (mode?: 'agency_admin' | 'owner') => void;
  previewBanner?: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [galleryTab, setGalleryTab] = useState<'all' | 'interior' | 'equipment'>('all');
  const [blogCategory, setBlogCategory] = useState<string>('All');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[1]?.id || plans[0]?.id || '');
  const [popupDismissed, setPopupDismissed] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    age: '',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
    heightCm: '',
    weightKg: '',
    fitnessGoal: 'Build Muscle & Strength',
    occupation: '',
    address: '',
    additionalInfo: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [lastSubmittedSummary, setLastSubmittedSummary] = useState('');

  const whatsappNumber = website.whatsappNumber || '+918210758776';
  const promo = website.promoBanner;
  const showPopupNow = Boolean(promo?.enabled && promo.displayStyle === 'popup' && !popupDismissed);
  const showInlinePromo = Boolean(promo?.enabled && promo.displayStyle === 'inline');

  const combinedGallery = [
    ...website.interiorGallery.map((g) => ({ ...g, category: 'interior' as const })),
    ...website.equipmentGallery.map((g) => ({ ...g, category: 'equipment' as const })),
  ].filter((item) => galleryTab === 'all' || item.category === galleryTab);

  const showBlogSection = website.sectionVisibility.blog !== false && blogs.length > 0;
  const blogCategories = ['All', ...Array.from(new Set(blogs.map((b) => b.category).filter(Boolean)))];
  const visibleBlogs = blogs.filter((b) => blogCategory === 'All' || b.category === blogCategory);
  const faqItems = buildFaqItems(website, plans);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePromoAction = (action: PromoScreenConfig['ctaAction']) => {
    if (action === 'plans') scrollTo('memberships');
    else scrollTo('register');
  };

  const handleChoosePlan = (planId: string) => {
    setSelectedPlanId(planId);
    setSubmittedRef(null);
    scrollTo('register');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const planId = selectedPlanId || plans[0]?.id || '';
      const planName = plans.find((p) => p.id === planId)?.name || 'Membership';
      const summary = `Hi A3FITNESS! I just submitted an enquiry.\nName: ${form.fullName}\nPhone: ${form.phone}\nAge: ${form.age}\nGoal: ${form.fitnessGoal}\nPlan: ${planName}`;
      const res = await apiRequest<{ enquiry: { id: string } }>('/api/public/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          age: Number(form.age),
          heightCm: Number(form.heightCm),
          weightKg: Number(form.weightKg),
          preferredPlanId: planId,
        }),
      });
      setSubmittedRef(res.enquiry.id);
      setLastSubmittedSummary(summary);
      setForm({
        fullName: '',
        phone: '',
        age: '',
        gender: 'Male',
        heightCm: '',
        weightKg: '',
        fitnessGoal: 'Build Muscle & Strength',
        occupation: '',
        address: '',
        additionalInfo: '',
      });
    } catch (err: any) {
      setSubmitError(err?.message || 'Unable to submit registration right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const generalJoinWhatsApp = buildWhatsAppJoinUrl(
    whatsappNumber,
    'Hi A3FITNESS! I want to join the gym. Please share membership plans and timings.',
  );

  const mapsQuery = encodeURIComponent(
    website.mapEmbedQuery || `${website.address} ${website.city}`.trim(),
  );
  const mapsDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return (
    <div className="min-h-screen bg-[#05070B] text-white">
      {previewBanner}

      {/* Top Bar Contract: strictly 3 zones — Wordmark, 5 concise single-line links, 1 primary action */}
      <header className="sticky top-0 z-40 border-b border-[#1A2434] bg-[#05070B]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-display text-2xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm text-[#C3CFE0]" aria-label="Primary navigation">
            {website.sectionVisibility.features && (
              <button type="button" onClick={() => scrollTo('features')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Features
              </button>
            )}
            {website.sectionVisibility.equipment && (
              <button type="button" onClick={() => scrollTo('equipment')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Equipment
              </button>
            )}
            {website.sectionVisibility.trainers && trainers.length > 0 && (
              <button type="button" onClick={() => scrollTo('trainers')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Trainers
              </button>
            )}
            {website.sectionVisibility.memberships && (
              <button type="button" onClick={() => scrollTo('memberships')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Memberships
              </button>
            )}
            {showBlogSection && (
              <button type="button" onClick={() => scrollTo('blog')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Blog
              </button>
            )}
            {website.sectionVisibility.location && (
              <button type="button" onClick={() => scrollTo('location')} className="hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                Contact
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => scrollTo('register')}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#7DD3FC] px-4 py-2 text-xs font-semibold text-[#05070B] hover:bg-[#38BDF8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Join Now
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="md:hidden rounded-lg border border-[#243247] p-2 text-white cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1A2434] bg-[#0B0F16] px-6 py-4 space-y-3">
            {website.sectionVisibility.features && (
              <button type="button" onClick={() => scrollTo('features')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Features</button>
            )}
            {website.sectionVisibility.equipment && (
              <button type="button" onClick={() => scrollTo('equipment')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Equipment</button>
            )}
            {website.sectionVisibility.trainers && trainers.length > 0 && (
              <button type="button" onClick={() => scrollTo('trainers')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Trainers</button>
            )}
            {website.sectionVisibility.memberships && (
              <button type="button" onClick={() => scrollTo('memberships')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Memberships</button>
            )}
            {showBlogSection && (
              <button type="button" onClick={() => scrollTo('blog')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Blog</button>
            )}
            {website.sectionVisibility.location && (
              <button type="button" onClick={() => scrollTo('location')} className="block w-full text-left text-sm text-[#D6E2F0] py-1.5">Contact</button>
            )}
            <div className="pt-2 border-t border-[#1F2A3A] flex flex-wrap gap-2">
              <button type="button" onClick={() => scrollTo('register')} className={`${btnPrimaryClass} flex-1 text-xs`}>Join Now</button>
              <a href={generalJoinWhatsApp} target="_blank" rel="noopener noreferrer" className={`${btnWhiteClass} flex-1 text-xs`}>
                <MessageCircle className="h-3.5 w-3.5" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </header>

      {/* If popup mode was dismissed, offer a quiet slim strip to reopen it */}
      {promo?.enabled && promo.displayStyle === 'popup' && popupDismissed && (
        <div className="border-b border-[#7DD3FC]/25 bg-[#0A1220] px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => setPopupDismissed(false)}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#7DD3FC] hover:text-white transition-colors cursor-pointer"
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{promo.headline} — View Offer Screen</span>
          </button>
        </div>
      )}

      {/* HERO SECTION */}
      <section className="relative min-h-[76vh] flex items-end overflow-hidden border-b border-[#1A2434]">
        <SafeImage
          src={website.heroImageUrl}
          alt="A3FITNESS gym strength training floor at Chitrwani Chowk, Bhatta Bajar, Purnea"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#05070B] via-[#05070B]/70 to-[#05070B]/35"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#05070B]/92 via-[#05070B]/50 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-6 pb-16 pt-28 md:pb-24">
          <div className="max-w-2xl animate-fade-in">
            <p className="text-xs font-medium text-[#7DD3FC] tracking-wide mb-3">
              {website.city} · Mon–Sat: 6:00 AM – 9:00 PM
            </p>
            <h1
              className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[0.98] tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {website.heroHeading}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#D8E3F0] leading-relaxed max-w-xl">
              {website.tagline}
            </p>
            <p className="mt-3 text-sm text-[#9BA9BC] leading-relaxed max-w-xl">
              {website.heroSubheading}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollTo('register')}
                className={btnPrimaryClass}
              >
                <span>Join Now</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href={generalJoinWhatsApp}
                target="_blank"
                rel="noopener noreferrer"
                className={btnWhiteClass}
              >
                <MessageCircle className="h-4 w-4" />
                <span>Join on WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => scrollTo('memberships')}
                className={btnSecondaryClass}
              >
                Explore Memberships
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE AESTHETIC COUNTDOWN TIMER & OFFER SCREEN */}
      {showInlinePromo && (
        <section id="live-offer" className="mx-auto max-w-7xl px-6 py-12 lg:py-16">
          <PromoScreen
            promo={promo}
            whatsappNumber={whatsappNumber}
            onAction={handlePromoAction}
            variant="inline"
          />
        </section>
      )}

      {/* POPUP MODE OVERLAY */}
      {showPopupNow && (
        <PromoScreen
          promo={promo}
          whatsappNumber={whatsappNumber}
          onAction={handlePromoAction}
          variant="popup"
          onClose={() => setPopupDismissed(true)}
        />
      )}

      {/* KEY CLUB FACTS STRIP */}
      <section className="border-y border-[#1A2434] bg-[#0B0F16]">
        <div className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#1A2434]">
          <div className="px-6 py-7">
            <p className="font-mono-num text-2xl font-semibold text-white">06</p>
            <p className="mt-1 text-xs text-[#9BA9BC]">Competition Power Racks</p>
          </div>
          <div className="px-6 py-7">
            <p className="font-mono-num text-2xl font-semibold text-white">50 kg</p>
            <p className="mt-1 text-xs text-[#9BA9BC]">Max Urethane Dumbbells</p>
          </div>
          <div className="px-6 py-7">
            <p className="font-mono-num text-2xl font-semibold text-white">15 hrs</p>
            <p className="mt-1 text-xs text-[#9BA9BC]">Mon–Sat Floor Availability</p>
          </div>
          <div className="px-6 py-7">
            <p className="font-mono-num text-2xl font-semibold text-[#7DD3FC]">
              {plans.length > 0 ? formatINR(Math.min(...plans.map((p) => p.price))) : '—'}
            </p>
            <p className="mt-1 text-xs text-[#9BA9BC]">Starting Membership Tier</p>
          </div>
        </div>
      </section>

      {/* KEY FEATURES */}
      {website.sectionVisibility.features && (
        <section id="features" className="mx-auto max-w-7xl px-6 py-20 lg:py-24">
          <div className="max-w-xl mb-12">
            <p className="text-xs font-medium text-[#7DD3FC] mb-2">Club Standards</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Everything Required For Real Progress
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-10 border-t border-[#1F2A3A] pt-10">
            {website.features.map((feat, idx) => (
              <div key={idx} className="flex gap-5 items-start">
                <span className="font-mono-num text-sm font-semibold text-[#7DD3FC] pt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}.
                </span>
                <div>
                  <h3 className="text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm text-[#9BA9BC] leading-relaxed">{feat.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CLIENT TRANSFORMATIONS */}
      {website.sectionVisibility.transformations && website.transformations.length > 0 && (
        <section id="transformations" className="border-y border-[#1A2434] bg-[#0B0F16] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-[#7DD3FC] mb-2">Member Outcomes</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Documented Transformations
                </h2>
              </div>
              <p className="text-xs text-[#9BA9BC] max-w-sm">
                Consistent training logs, coach check-ins, and tracked body weight records across 12 to 20 week blocks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {website.transformations.map((item) => (
                <article
                  key={item.id}
                  className="group overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0E131B] transition-colors hover:border-[#7DD3FC]/40"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-[#080C12]">
                    <SafeImage
                      src={item.imageUrl}
                      alt={item.memberName}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      fallbackLabel={item.memberName}
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[#9BA9BC]">
                      {item.program} <span aria-hidden="true">·</span> {item.timeframe}
                    </p>
                    <h3 className="mt-1.5 text-lg font-semibold text-white">{item.memberName}</h3>
                    <p className="mt-2 text-sm text-[#B8C6D8] leading-relaxed">{item.resultSummary}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* INTERIOR & EQUIPMENT GALLERY */}
      {website.sectionVisibility.equipment && (
        <section id="equipment" className="mx-auto max-w-7xl px-6 py-20 lg:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-medium text-[#7DD3FC] mb-2">Inside A3FITNESS</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Facility & Equipment Gallery
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-[#0E131B] border border-[#1F2A3A] p-1 self-start">
              {(['all', 'interior', 'equipment'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setGalleryTab(tab)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    galleryTab === tab
                      ? 'bg-[#7DD3FC] text-[#05070B] font-semibold'
                      : 'text-[#9BA9BC] hover:text-white'
                  }`}
                >
                  {tab === 'all' ? 'All Spaces' : tab === 'interior' ? 'Interior' : 'Equipment'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {combinedGallery.map((g) => (
              <figure key={g.id} className="overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0E131B]">
                <div className="aspect-[4/3] overflow-hidden">
                  <SafeImage
                    src={g.imageUrl}
                    alt={g.title}
                    className="h-full w-full object-cover hover:scale-[1.03] transition-transform duration-500"
                    fallbackLabel={g.title}
                  />
                </div>
                <figcaption className="p-4">
                  <p className="text-xs text-[#7DD3FC] capitalize">{g.category}</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">{g.title}</p>
                  <p className="mt-1 text-xs text-[#9BA9BC] leading-relaxed">{g.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* TRAINERS */}
      {website.sectionVisibility.trainers && trainers.length > 0 && (
        <section id="trainers" className="border-y border-[#1A2434] bg-[#0B0F16] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-xl mb-12">
              <p className="text-xs font-medium text-[#7DD3FC] mb-2">Coaching Team</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Guided By Experienced Coaches
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {trainers.map((t) => (
                <article key={t.id} className="overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0E131B]">
                  <div className="aspect-[3/4] overflow-hidden bg-[#080C12]">
                    <SafeImage
                      src={t.photoUrl}
                      alt={t.fullName}
                      className="h-full w-full object-cover object-top"
                      fallbackLabel={t.fullName}
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-[#7DD3FC]">{t.specialisation}</p>
                    <h3 className="mt-1 text-xl font-semibold text-white">{t.fullName}</h3>
                    {t.notes && <p className="mt-2 text-xs text-[#9BA9BC] leading-relaxed">{t.notes}</p>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ABOUT */}
      {website.sectionVisibility.about && (
        <section id="about" className="mx-auto max-w-7xl px-6 py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#7DD3FC] mb-2">About A3FITNESS</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                {website.aboutHeading}
              </h2>
              <p className="mt-5 text-sm sm:text-base text-[#B8C6D8] leading-relaxed">
                {website.aboutBody}
              </p>
              <div className="mt-8 pt-6 border-t border-[#1F2A3A] grid grid-cols-2 gap-6">
                <div>
                  <p className="text-xs text-[#9BA9BC]">Operating Hours</p>
                  <p className="mt-1 text-sm text-white">{website.openingHours}</p>
                </div>
                <div>
                  <p className="text-xs text-[#9BA9BC]">WhatsApp & Calls</p>
                  <a
                    href={generalJoinWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block font-mono-num text-sm text-[#7DD3FC] hover:underline"
                  >
                    {whatsappNumber}
                  </a>
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 overflow-hidden rounded-xl border border-[#1F2A3A] min-h-[300px]">
              <SafeImage
                src={website.interiorGallery[0]?.imageUrl || website.heroImageUrl}
                alt="A3FITNESS gym interior and workout floor in Purnea (Purnia), Bihar"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>
      )}

      {/* MEMBERSHIP PLANS */}
      {website.sectionVisibility.memberships && (
        <section id="memberships" className="border-y border-[#1A2434] bg-[#0B0F16] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-xl mb-12">
              <p className="text-xs font-medium text-[#7DD3FC] mb-2">Membership Tiers</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Transparent Plans With Zero Hidden Fees
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
              {plans.map((plan) => {
                const featured = plan.durationDays === 180 || plan.durationDays === 365;
                const wasMatch = plan.specialOffer?.match(/Was\s*₹([\d,]+)/i);
                const originalPriceLabel = wasMatch ? `₹${wasMatch[1]}` : null;
                const planWaUrl = buildWhatsAppJoinUrl(
                  whatsappNumber,
                  `Hi A3FITNESS! I want to join the ${plan.name} plan (${formatINR(plan.price)} for ${plan.durationDays} days). Please guide me with registration.`,
                );
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col rounded-xl border p-6 transition-colors ${
                      featured
                        ? 'border-[#7DD3FC]/70 bg-[#0E1624]'
                        : 'border-[#1F2A3A] bg-[#0E131B] hover:border-[#7DD3FC]/40'
                    }`}
                  >
                    <div className="min-h-[34px] flex items-end">
                      {plan.specialOffer ? (
                        <p className="text-xs font-medium text-[#7DD3FC] leading-snug">{plan.specialOffer}</p>
                      ) : (
                        <p className="text-xs text-[#9BA9BC]">{plan.durationDays} days access</p>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-2xl font-bold text-white">{plan.name}</h3>
                    <div className="mt-4 pb-5 border-b border-[#1F2A3A]">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono-num text-3xl font-semibold text-white">
                          {formatINR(plan.price)}
                        </span>
                        {originalPriceLabel && (
                          <span className="font-mono-num text-base text-[#64748B] line-through">
                            {originalPriceLabel}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#9BA9BC]">For {plan.durationDays} days</p>
                    </div>

                    <ul className="mt-5 flex-1 space-y-2 text-xs sm:text-[13px] leading-snug text-[#D6E2F0]">
                      {plan.benefits.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC] mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-6 space-y-2">
                      <button
                        type="button"
                        onClick={() => handleChoosePlan(plan.id)}
                        className={`w-full ${featured ? btnPrimaryClass : btnWhiteClass}`}
                      >
                        Register for {plan.name.split(' ')[0]}
                      </button>
                      <a
                        href={planWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#243247] bg-transparent px-3 py-2 text-xs font-medium text-[#7DD3FC] hover:bg-[#7DD3FC]/10 hover:border-[#7DD3FC]/50 transition-colors"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Join on WhatsApp</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* REGISTRATION / ENQUIRY FORM */}
      <section id="register" className="mx-auto max-w-7xl px-6 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#7DD3FC] mb-2">Membership Registration</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Start Your Membership Enquiry
            </h2>
            <p className="mt-4 text-sm text-[#9BA9BC] leading-relaxed">
              Submit your training goals and preferred plan below, or reach us directly on WhatsApp for instant joining assistance.
            </p>
            <div className="mt-8 space-y-4 border-t border-[#1F2A3A] pt-6 text-sm text-[#C8D4E3]">
              <div className="flex items-start gap-3">
                <MessageCircle className="h-4 w-4 text-[#7DD3FC] mt-0.5 shrink-0" />
                <a href={generalJoinWhatsApp} target="_blank" rel="noopener noreferrer" className="font-mono-num text-[#7DD3FC] hover:underline">
                  WhatsApp: {whatsappNumber}
                </a>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="h-4 w-4 text-[#7DD3FC] mt-0.5 shrink-0" />
                <span className="font-mono-num">{website.contactPhone}</span>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="h-4 w-4 text-[#7DD3FC] mt-0.5 shrink-0" />
                <span>{website.contactEmail}</span>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="h-4 w-4 text-[#7DD3FC] mt-0.5 shrink-0" />
                <span>{website.openingHours}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-6 sm:p-8">
              {submittedRef ? (
                <div className="py-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#7DD3FC]/15 text-[#7DD3FC]">
                    <Check className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-xl font-semibold text-white">Registration Enquiry Received</h3>
                  <p className="mt-2 text-sm text-[#9BA9BC] max-w-md mx-auto">
                    Your details have been forwarded directly to the A3FITNESS management desk. Reference ID:{' '}
                    <span className="font-mono-num text-white">{submittedRef}</span>.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <a
                      href={buildWhatsAppJoinUrl(whatsappNumber, lastSubmittedSummary)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnPrimaryClass}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Send Details on WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setSubmittedRef(null)}
                      className={btnSecondaryClass}
                    >
                      Submit Another Enquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Full Name" required>
                      <input
                        type="text"
                        required
                        className={inputClass}
                        placeholder="e.g. Rohan Kulkarni"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      />
                    </Field>
                    <Field label="Phone Number" required>
                      <input
                        type="tel"
                        required
                        className={inputClass}
                        placeholder="e.g. 8210758776"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <Field label="Age" required>
                      <input
                        type="number"
                        required
                        min={12}
                        max={100}
                        className={inputClass}
                        placeholder="26"
                        value={form.age}
                        onChange={(e) => setForm({ ...form, age: e.target.value })}
                      />
                    </Field>
                    <Field label="Gender" required>
                      <select
                        className={inputClass}
                        value={form.gender}
                        onChange={(e) => setForm({ ...form, gender: e.target.value as any })}
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </Field>
                    <Field label="Height (cm)" required>
                      <input
                        type="number"
                        required
                        min={100}
                        max={250}
                        className={inputClass}
                        placeholder="175"
                        value={form.heightCm}
                        onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                      />
                    </Field>
                    <Field label="Weight (kg)" required>
                      <input
                        type="number"
                        required
                        step="0.1"
                        min={25}
                        max={300}
                        className={inputClass}
                        placeholder="74"
                        value={form.weightKg}
                        onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                      />
                    </Field>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Fitness Goal" required>
                      <input
                        type="text"
                        required
                        className={inputClass}
                        placeholder="Fat loss, strength, muscle gain..."
                        value={form.fitnessGoal}
                        onChange={(e) => setForm({ ...form, fitnessGoal: e.target.value })}
                      />
                    </Field>
                    <Field label="Occupation">
                      <input
                        type="text"
                        className={inputClass}
                        placeholder="Software engineer, student..."
                        value={form.occupation}
                        onChange={(e) => setForm({ ...form, occupation: e.target.value })}
                      />
                    </Field>
                  </div>

                  <Field label="Preferred Membership Plan" required>
                    <select
                      className={inputClass}
                      value={selectedPlanId || plans[0]?.id || ''}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatINR(p.price)} ({p.durationDays} days)
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Address">
                    <input
                      type="text"
                      className={inputClass}
                      placeholder="Neighbourhood / Street address"
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                    />
                  </Field>

                  <Field label="Additional Information">
                    <textarea
                      rows={3}
                      className={inputClass}
                      placeholder="Preferred workout timing, injuries, or coaching questions..."
                      value={form.additionalInfo}
                      onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
                    />
                  </Field>

                  {submitError && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                      {submitError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-3">
                    <button type="submit" disabled={submitting} className={`${btnPrimaryClass} flex-1`}>
                      {submitting ? 'Submitting Registration...' : 'Submit Membership Registration'}
                    </button>
                    <a
                      href={generalJoinWhatsApp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={btnWhiteClass}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Quick WhatsApp Join</span>
                    </a>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* BLOG & FITNESS GUIDES (SEO + LOCAL CONTENT) */}
      {showBlogSection && (
        <section id="blog" className="border-t border-[#1A2434] bg-[#0B0F16] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-[#7DD3FC] mb-2">A3FITNESS Blog & Local Updates</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Fitness Guides for Purnea & Purnia
                </h2>
                <p className="mt-2 text-sm text-[#9BA9BC]">
                  Practical strength training tips, fat-loss advice, diet guidance, and updates from our club at Chitrwani Chowk, Bhatta Bajar.
                </p>
              </div>

              {blogCategories.length > 2 && (
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#1F2A3A] bg-[#0E131B] p-1 self-start">
                  {blogCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBlogCategory(cat)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        blogCategory === cat
                          ? 'bg-[#7DD3FC] text-[#05070B] font-semibold'
                          : 'text-[#9BA9BC] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleBlogs.map((post) => {
                const dateLabel = post.publishedAt
                  ? new Date(post.publishedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '';
                return (
                  <article
                    key={post.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#0E131B] transition-colors hover:border-[#7DD3FC]/50"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBlog?.(post)}
                      className="text-left flex flex-col flex-1 cursor-pointer"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#080C12]">
                        <SafeImage
                          src={post.coverImageUrl}
                          alt={`${post.title} — A3FITNESS Purnea`}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          fallbackLabel={post.category}
                        />
                      </div>
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-medium text-[#7DD3FC]">{post.category}</span>
                          {dateLabel && (
                            <>
                              <span className="text-[#334155]" aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#9BA9BC]">
                                <Calendar className="h-3 w-3" />
                                {dateLabel}
                              </span>
                            </>
                          )}
                          <span className="text-[#334155]" aria-hidden="true">·</span>
                          <span className="text-[#9BA9BC]">{post.readTimeMinutes || 1} min read</span>
                        </div>
                        <h3 className="mt-2.5 font-display text-xl font-bold leading-snug text-white group-hover:text-[#7DD3FC] transition-colors">
                          {post.title}
                        </h3>
                        <p className="mt-2 text-xs sm:text-sm text-[#9BA9BC] leading-relaxed line-clamp-3 flex-1">
                          {post.excerpt}
                        </p>
                        <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#7DD3FC] transition-colors">
                          <span>Read Full Guide</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* LOCAL SEO FAQ ACCORDION */}
      <section id="faq" className="mx-auto max-w-4xl px-6 py-20 lg:py-24">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-medium text-[#7DD3FC] mb-2">Questions & Answers</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
            Frequently Asked Questions
          </h2>
          <p className="mt-2 text-sm text-[#9BA9BC]">
            Everything to know before visiting A3FITNESS at Chitrwani Chowk, Bhatta Bajar, Purnea (Purnia).
          </p>
        </div>

        <div className="space-y-3">
          {faqItems.map((item, idx) => (
            <details
              key={idx}
              className="group rounded-xl border border-[#1F2A3A] bg-[#0E131B] transition-colors open:border-[#7DD3FC]/40"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm sm:text-base font-medium text-white hover:text-[#7DD3FC] transition-colors">
                <span>{item.question}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-[#7DD3FC] transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-5 pt-1 text-xs sm:text-sm leading-relaxed text-[#B8C6D8] border-t border-[#1A2434]/70">
                {item.answer}
              </div>
            </details>
          ))}
        </div>
      </section>

      {/* LOCATION & GOOGLE MAPS */}
      {website.sectionVisibility.location && (
        <section id="location" className="border-t border-[#1A2434] bg-[#0B0F16] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-7">
                <div>
                  <p className="text-xs font-medium text-[#7DD3FC] mb-2">Find The Club</p>
                  <h2 className="font-display text-3xl font-bold text-white">Location & Directions</h2>
                  <div className="mt-6 space-y-4 text-sm text-[#C8D4E3]">
                    <div className="flex items-start gap-3">
                      <MapPin className="h-4 w-4 text-[#7DD3FC] mt-1 shrink-0" />
                      <div>
                        <p className="text-white font-medium">{website.address}</p>
                        <p className="text-[#9BA9BC]">{website.city}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Clock className="h-4 w-4 text-[#7DD3FC] mt-1 shrink-0" />
                      <p className="text-[#9BA9BC]">{website.openingHours}</p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Phone className="h-4 w-4 text-[#7DD3FC] mt-1 shrink-0" />
                      <a href={`tel:${website.contactPhone}`} className="font-mono-num text-white hover:text-[#7DD3FC] transition-colors">
                        {website.contactPhone}
                      </a>
                    </div>
                    <div className="flex items-start gap-3">
                      <MessageCircle className="h-4 w-4 text-[#7DD3FC] mt-1 shrink-0" />
                      <a href={generalJoinWhatsApp} target="_blank" rel="noopener noreferrer" className="font-mono-num text-[#7DD3FC] hover:underline">
                        WhatsApp: {whatsappNumber}
                      </a>
                    </div>
                  </div>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btnPrimaryClass}
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <a
                    href={generalJoinWhatsApp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={btnWhiteClass}
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Message Us</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 relative overflow-hidden rounded-xl border border-[#1F2A3A] bg-[#080C12] min-h-[300px] flex flex-col justify-between p-8">
                {/* Architectural Dark Map Grid */}
                <svg className="absolute inset-0 h-full w-full opacity-30 pointer-events-none" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                  <defs>
                    <pattern id="mapgrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#243247" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="800" height="400" fill="url(#mapgrid)" />
                  <path d="M 0 180 Q 250 140 420 200 T 800 170" fill="none" stroke="#7DD3FC" strokeWidth="2.5" strokeOpacity="0.7" />
                  <path d="M 320 0 L 400 400" fill="none" stroke="#475569" strokeWidth="2" />
                  <path d="M 540 0 L 460 400" fill="none" stroke="#334155" strokeWidth="1.5" />
                  <path d="M 100 320 L 720 80" fill="none" stroke="#334155" strokeWidth="1.5" />
                </svg>

                <div className="relative z-10 flex items-center justify-between text-xs text-[#9BA9BC]">
                  <span>Google Maps Pin</span>
                  <span className="font-mono-num">
                    {website.mapLatitude}, {website.mapLongitude}
                  </span>
                </div>

                <div className="relative z-10 my-auto flex flex-col items-center text-center py-6">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#7DD3FC] text-[#05070B] shadow-lg shadow-[#7DD3FC]/25">
                    <MapPin className="h-7 w-7" />
                  </div>
                  <p className="mt-4 font-display text-2xl font-bold text-white">A3FITNESS Club</p>
                  <p className="mt-1 text-sm text-[#B8C6D8] max-w-md">{website.address}</p>
                  <p className="mt-0.5 text-xs text-[#9BA9BC]">{website.city}</p>
                </div>

                <div className="relative z-10 flex justify-center">
                  <a
                    href={mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7DD3FC] hover:underline"
                  >
                    <span>Get Turn-by-Turn Directions</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* FOOTER */}
      <footer className="border-t border-[#1A2434] bg-[#05070B]">
        <div className="mx-auto max-w-7xl px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <p className="font-display text-2xl font-bold text-white">
              A3<span className="text-[#7DD3FC]">FITNESS</span>
            </p>
            <p className="mt-2 text-xs text-[#9BA9BC] max-w-sm">{website.footerText}</p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#9BA9BC]">
            <a href={generalJoinWhatsApp} target="_blank" rel="noopener noreferrer" className="text-[#7DD3FC] hover:text-white transition-colors">
              WhatsApp {whatsappNumber}
            </a>
            {website.socialLinks.instagram && (
              <a href={website.socialLinks.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:text-[#7DD3FC] transition-colors">
                <Instagram className="h-4 w-4" />
              </a>
            )}
            {website.socialLinks.youtube && (
              <a href={website.socialLinks.youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="hover:text-[#7DD3FC] transition-colors">
                <Youtube className="h-4 w-4" />
              </a>
            )}
            {website.socialLinks.facebook && (
              <a href={website.socialLinks.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="hover:text-[#7DD3FC] transition-colors">
                <Facebook className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>
        <div className="border-t border-[#141B26] px-6 pt-5 pb-20 sm:pb-6">
          <div className="mx-auto max-w-7xl flex flex-col items-center justify-center gap-2.5 text-center text-xs">
            <p className="text-[#64748B]">© {new Date().getFullYear()} A3FITNESS. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[#9BA9BC]">
              <button
                type="button"
                onClick={() => onOpenAuth('agency_admin')}
                className="hover:text-[#7DD3FC] transition-colors cursor-pointer"
              >
                Agency Admin Sign In
              </button>
              <span className="text-[#334155]" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onOpenAuth('owner')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Owner + Trainer Sign In
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Join Button */}
      <a
        href={generalJoinWhatsApp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Join A3FITNESS on WhatsApp (${whatsappNumber})`}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-white px-4 py-3 text-xs font-semibold text-[#05070B] shadow-xl shadow-black/50 ring-2 ring-[#7DD3FC] hover:bg-[#7DD3FC] transition-colors cursor-pointer"
      >
        <MessageCircle className="h-4 w-4 text-[#05070B]" />
        <span className="hidden sm:inline">Join on WhatsApp</span>
      </a>
    </div>
  );
}
