import { useState, type FormEvent } from 'react';
import { Button, Dialog, TextInput, useModal } from '@/components/ui';
import { backendApi, type BackendCourse } from '@/lib/backendApi';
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
        currency: 'USD',
        category: category.trim() || 'Engineering',
      });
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
          label="Price (USD — 0 for Free)"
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
      </form>
    </Dialog>
  );
}
