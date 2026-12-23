import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Plus, Save, Trash2, Upload, X } from 'lucide-react';
import type { BlogPost, MembershipPlan, WebsiteContent } from '../../shared/types';
import { apiRequest, uploadImageFile } from '../../client/api';
import { PublicWebsite } from '../PublicWebsite';
import { btnPrimaryClass, btnSecondaryClass, Field, inputClass, SafeImage } from '../ui';

export function WebsiteEditorView({
  initialWebsite,
  plans,
  trainers,
  blogs = [],
  onPublished,
  onToast,
}: {
  initialWebsite: WebsiteContent;
  plans: MembershipPlan[];
  trainers: { id: string; fullName: string; photoUrl: string; specialisation: string; notes: string }[];
  blogs?: BlogPost[];
  onPublished: (w: WebsiteContent) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [draft, setDraft] = useState<WebsiteContent>(initialWebsite);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setDraft(initialWebsite);
  }, [initialWebsite]);

  useEffect(() => {
    if (!previewOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [previewOpen]);

  const handleUpload = async (file: File | undefined, cb: (url: string) => void) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      cb(url);
      onToast('Image uploaded to draft.');
    } catch (err: any) {
      onToast(err?.message || 'Upload failed.', 'err');
    } finally {
      setUploading(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      const res = await apiRequest<{ website: WebsiteContent }>('/api/website', {
        method: 'PUT',
        body: JSON.stringify(draft),
      });
      onPublished(res.website);
      onToast('Public website updated and published.');
    } catch (err: any) {
      onToast(err?.message || 'Unable to publish changes.', 'err');
    } finally {
      setSaving(false);
    }
  };

  const previewOverlay =
    previewOpen && typeof document !== 'undefined'
      ? createPortal(
          <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#05070B]">
            <PublicWebsite
              website={draft}
              plans={plans.filter((p) => p.active)}
              trainers={trainers}
              blogs={blogs.filter((b) => b.status === 'published')}
              onOpenAuth={() => setPreviewOpen(false)}
              previewBanner={
                <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-4 bg-[#7DD3FC] px-6 py-2.5 text-[#05070B]">
                  <span className="text-xs font-semibold">Live Preview Mode — Changes are not published until you click Publish Changes.</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setPreviewOpen(false)} className="rounded-md bg-[#05070B]/10 px-3 py-1 text-xs font-semibold hover:bg-[#05070B]/20 cursor-pointer flex items-center gap-1">
                      <X className="h-3.5 w-3.5" />
                      <span>Exit Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handlePublish();
                        setPreviewOpen(false);
                      }}
                      className="rounded-md bg-[#05070B] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                    >
                      Publish Now
                    </button>
                  </div>
                </div>
              }
            />
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Website Customisation Panel</h1>
          <p className="text-xs text-[#9BA9BC] mt-0.5">Edit headlines, galleries, contact details, section visibility, and preview before publishing.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPreviewOpen(true)} className={btnSecondaryClass}>
            <Eye className="h-4 w-4" />
            <span>Preview Site</span>
          </button>
          <button type="button" disabled={saving} onClick={handlePublish} className={btnPrimaryClass}>
            <Save className="h-4 w-4" />
            <span>{saving ? 'Publishing...' : 'Publish Changes'}</span>
          </button>
        </div>
      </div>

      {/* Hero & About */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Hero Section</h2>
          <Field label="Homepage Heading">
            <input className={inputClass} value={draft.heroHeading} onChange={(e) => setDraft({ ...draft, heroHeading: e.target.value })} />
          </Field>
          <Field label="Tagline">
            <input className={inputClass} value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
          </Field>
          <Field label="Hero Description">
            <textarea rows={3} className={inputClass} value={draft.heroSubheading} onChange={(e) => setDraft({ ...draft, heroSubheading: e.target.value })} />
          </Field>
          <div className="flex items-center gap-4">
            <SafeImage src={draft.heroImageUrl} alt="Hero preview" className="h-16 w-28 rounded-lg object-cover border border-[#243247]" />
            <label className={`${btnSecondaryClass} text-xs cursor-pointer`}>
              <Upload className="h-3.5 w-3.5" />
              <span>{uploading ? 'Uploading...' : 'Replace Hero Image'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0], (url) => setDraft((d) => ({ ...d, heroImageUrl: url })))} />
            </label>
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">About & Contact Details</h2>
          <Field label="About Heading">
            <input className={inputClass} value={draft.aboutHeading} onChange={(e) => setDraft({ ...draft, aboutHeading: e.target.value })} />
          </Field>
          <Field label="About Description">
            <textarea rows={3} className={inputClass} value={draft.aboutBody} onChange={(e) => setDraft({ ...draft, aboutBody: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Contact Phone">
              <input className={inputClass} value={draft.contactPhone} onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })} />
            </Field>
            <Field label="WhatsApp Join Number">
              <input className={inputClass} value={draft.whatsappNumber || '+918210758776'} onChange={(e) => setDraft({ ...draft, whatsappNumber: e.target.value })} placeholder="+918210758776" />
            </Field>
            <Field label="Contact Email">
              <input className={inputClass} value={draft.contactEmail} onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} />
            </Field>
          </div>
          <Field label="Opening Hours">
            <input className={inputClass} value={draft.openingHours} onChange={(e) => setDraft({ ...draft, openingHours: e.target.value })} />
          </Field>
        </div>
      </div>

      {/* Location, Map & Socials */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Location & Google Maps</h2>
          <Field label="Street Address">
            <input className={inputClass} value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
          </Field>
          <Field label="City / Postal Code">
            <input className={inputClass} value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} />
          </Field>
          <Field label="Google Maps Search Query">
            <input className={inputClass} value={draft.mapEmbedQuery} onChange={(e) => setDraft({ ...draft, mapEmbedQuery: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Latitude">
              <input className={inputClass} value={draft.mapLatitude} onChange={(e) => setDraft({ ...draft, mapLatitude: e.target.value })} />
            </Field>
            <Field label="Longitude">
              <input className={inputClass} value={draft.mapLongitude} onChange={(e) => setDraft({ ...draft, mapLongitude: e.target.value })} />
            </Field>
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Social Links, Footer & Section Visibility</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Instagram URL">
              <input className={inputClass} value={draft.socialLinks.instagram} onChange={(e) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, instagram: e.target.value } })} />
            </Field>
            <Field label="YouTube URL">
              <input className={inputClass} value={draft.socialLinks.youtube} onChange={(e) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, youtube: e.target.value } })} />
            </Field>
            <Field label="Facebook URL">
              <input className={inputClass} value={draft.socialLinks.facebook} onChange={(e) => setDraft({ ...draft, socialLinks: { ...draft.socialLinks, facebook: e.target.value } })} />
            </Field>
          </div>
          <Field label="Footer Text">
            <input className={inputClass} value={draft.footerText} onChange={(e) => setDraft({ ...draft, footerText: e.target.value })} />
          </Field>
          <div>
            <p className="text-xs font-medium text-[#9BA9BC] mb-2">Visible Homepage Sections</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs text-[#D4D4D4]">
              {Object.entries(draft.sectionVisibility).map(([key, val]) => (
                <label key={key} className="flex items-center gap-2 rounded-lg border border-[#1F2A3A] bg-[#080C12] px-3 py-2 cursor-pointer capitalize">
                  <input
                    type="checkbox"
                    checked={val}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        sectionVisibility: { ...draft.sectionVisibility, [key]: e.target.checked },
                      })
                    }
                  />
                  <span>{key}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Galleries */}
      <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Client Transformations</h2>
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                transformations: [
                  ...draft.transformations,
                  {
                    id: `tr-${Date.now()}`,
                    memberName: 'New Client Story',
                    program: '12-Week Transformation',
                    timeframe: '12 Weeks',
                    resultSummary: 'Add measured progress summary.',
                    imageUrl: draft.heroImageUrl,
                  },
                ],
              })
            }
            className={`${btnSecondaryClass} py-1.5 text-xs`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Transformation</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {draft.transformations.map((tr, idx) => (
            <div key={tr.id} className="rounded-lg border border-[#1F2A3A] bg-[#080C12] p-3 space-y-2">
              <div className="flex items-center gap-2">
                <SafeImage src={tr.imageUrl} alt={tr.memberName} className="h-12 w-12 rounded object-cover" />
                <label className="text-xs text-[#7DD3FC] hover:underline cursor-pointer">
                  Replace Photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleUpload(e.target.files?.[0], (url) => {
                        const copy = [...draft.transformations];
                        copy[idx] = { ...tr, imageUrl: url };
                        setDraft({ ...draft, transformations: copy });
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label="Remove transformation"
                  onClick={() => setDraft({ ...draft, transformations: draft.transformations.filter((_, i) => i !== idx) })}
                  className="ml-auto text-[#777] hover:text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <input
                className={`${inputClass} py-1.5 text-xs`}
                value={tr.memberName}
                onChange={(e) => {
                  const copy = [...draft.transformations];
                  copy[idx] = { ...tr, memberName: e.target.value };
                  setDraft({ ...draft, transformations: copy });
                }}
              />
              <textarea
                rows={2}
                className={`${inputClass} py-1.5 text-xs`}
                value={tr.resultSummary}
                onChange={(e) => {
                  const copy = [...draft.transformations];
                  copy[idx] = { ...tr, resultSummary: e.target.value };
                  setDraft({ ...draft, transformations: copy });
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {previewOverlay}
    </div>
  );
}
