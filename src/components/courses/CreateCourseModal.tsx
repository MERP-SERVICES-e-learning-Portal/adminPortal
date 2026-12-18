import { useState, type FormEvent } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { Button, Dialog, TextInput, useModal } from '@/components/ui';
import { backendApi, type BackendCourse } from '@/lib/backendApi';
import { uploadCourseCoverImage } from '@/lib/courseMedia';
import { ApiError } from '@/lib/http';

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CreateCourseModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (course: BackendCourse) => void;
}) {
  const modal = useModal();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [priceUsd, setPriceUsd] = useState('49');
  const [category, setCategory] = useState('Engineering');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugEdited) {
      setSlug(toSlug(val));
    }
  };

  const resetAndClose = () => {
    setTitle('');
    setSlug('');
    setSlugEdited(false);
    setDescription('');
    setPriceUsd('49');
    setCategory('Engineering');
    setCoverFile(null);
    setCoverPreview(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !slug.trim()) return;
    setSubmitting(true);
    try {
      const created = await backendApi.courses.create({
        title: title.trim(),
        slug: slug.trim(),
        description: description.trim() || title.trim(),
        priceCents: Math.max(0, Math.round((Number(priceUsd) || 0) * 100)),
        currency: 'NGN',
        category: category.trim() || 'Engineering',
      });
      if (coverFile) {
        try {
          await uploadCourseCoverImage(created.id, coverFile);
        } catch {
          // Cover upload can also be retried from Course Hero Header
        }
      }
      resetAndClose();
      onCreated(created);
      void modal.response({
        tone: 'success',
        badge: 'DRAFT',
        title: 'Draft Course Created',
        message: 'Your course is ready in the Course Studio. Add modules, lessons, and video media next.',
        details: [
          { label: 'Title', value: created.title },
          { label: 'Course Address', value: `/${created.slug}` },
          { label: 'Category', value: created.category },
          { label: 'Price', value: created.priceCents > 0 ? `$${(created.priceCents / 100).toFixed(2)}` : 'Free' },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Could Not Create Course',
        message: err instanceof ApiError ? err.message : 'Unable to create draft course.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={resetAndClose}
      title="Create Draft Course"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={resetAndClose}>
            Cancel
          </Button>
          <Button type="submit" form="create-course-form" loading={submitting}>
            Create Draft Course
          </Button>
        </>
      }
    >
      <form id="create-course-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <TextInput
          label="Course Title"
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          placeholder="Distributed Systems & Kubernetes Architecture"
          required
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput
            label="Course Web Address"
            value={slug}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value);
            }}
            placeholder="distributed-systems"
            required
          />
          <TextInput
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Engineering"
          />
        </div>
        <TextInput
          label="Price (NGN ₦ — 0 for Free)"
          type="number"
          value={priceUsd}
          onChange={(e) => setPriceUsd(e.target.value)}
        />
        <div>
          <label htmlFor="course-desc" className="mb-1.5 block text-label-md text-fg">
            Course Summary &amp; Learning Outcomes
          </label>
          <textarea
            id="course-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enterprise-grade backend engineering with Docker, Kubernetes, Redis, and PostgreSQL."
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-md text-fg outline-none focus:border-line-focus"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-label-md text-fg">
            Course Cover Image (Optional)
          </label>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong bg-surface p-3 transition hover:bg-surface-hover">
            {coverPreview ? (
              <img src={coverPreview} alt="Cover preview" className="h-12 w-20 rounded object-cover" />
            ) : (
              <span className="flex h-12 w-20 items-center justify-center rounded bg-subtle text-fg-secondary">
                <ImageIcon size={18} aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-body-sm font-medium text-fg">
                {coverFile ? coverFile.name : 'Choose cover image (PNG, JPG, WebP)'}
              </div>
              <div className="text-caption text-fg-secondary">Recommended 16:9 ratio, max 10 MB</div>
            </div>
            <input
              type="file"
              accept="image/*,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] || null;
                setCoverFile(f);
                setCoverPreview(f ? URL.createObjectURL(f) : null);
              }}
            />
          </label>
        </div>
      </form>
    </Dialog>
  );
}
