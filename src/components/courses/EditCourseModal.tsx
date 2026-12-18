import { useEffect, useState, type FormEvent } from 'react';
import { Button, Dialog, TextInput, useModal } from '@/components/ui';
import { backendApi, type BackendCourse } from '@/lib/backendApi';
import { ApiError } from '@/lib/http';

export function EditCourseModal({
  course,
  open,
  onClose,
  onUpdated,
}: {
  course: BackendCourse | null;
  open: boolean;
  onClose: () => void;
  onUpdated: (updated: BackendCourse) => void;
}) {
  const modal = useModal();
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('');
  const [priceUsd, setPriceUsd] = useState('0');
  const [passingScore, setPassingScore] = useState('70');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!course || !open) return;
    setTitle(course.title);
    setSlug(course.slug);
    setCategory(course.category || 'Engineering');
    setPriceUsd(String((course.priceCents || 0) / 100));
    setPassingScore(String(course.passingScore || 70));
    setDescription(course.description || '');
  }, [course, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!course || !title.trim() || !slug.trim()) return;
    setSaving(true);
    try {
      const updated = await backendApi.courses.update(course.id, {
        title: title.trim(),
        slug: slug.trim(),
        category: category.trim() || 'Engineering',
        priceCents: Math.max(0, Math.round((Number(priceUsd) || 0) * 100)),
        passingScore: Math.min(100, Math.max(1, Number(passingScore) || 70)),
        description: description.trim() || title.trim(),
      });
      onClose();
      onUpdated(updated);
      void modal.response({
        tone: 'success',
        badge: updated.status,
        title: 'Course Updated',
        message: 'Course metadata and syllabus details have been saved.',
        details: [
          { label: 'Title', value: updated.title },
          { label: 'Course Address', value: `/${updated.slug}` },
          { label: 'Passing Score', value: `${updated.passingScore}%` },
        ],
      });
    } catch (err) {
      void modal.response({
        tone: 'danger',
        title: 'Course Update Failed',
        message: err instanceof ApiError ? err.message : 'Unable to update course metadata.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Edit Course Details"
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-course-form" loading={saving}>
            Save Changes
          </Button>
        </>
      }
    >
      <form id="edit-course-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <TextInput
          label="Course Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput
            label="Course Web Address"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
          />
          <TextInput
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextInput
            label="Price (NGN ₦ — 0 for Free)"
            type="number"
            value={priceUsd}
            onChange={(e) => setPriceUsd(e.target.value)}
          />
          <TextInput
            label="Passing Score (%)"
            type="number"
            value={passingScore}
            onChange={(e) => setPassingScore(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="edit-course-desc" className="mb-1.5 block text-label-md text-fg">
            Course Description
          </label>
          <textarea
            id="edit-course-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-body-md text-fg outline-none focus:border-line-focus"
          />
        </div>
      </form>
    </Dialog>
  );
}
