import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, PlayCircle, Search, Tag, X } from 'lucide-react';
import { Badge } from '@/components/ui';
import { backendApi } from '@/lib/backendApi';
import { formatNGN } from '@/lib/format';

interface SmartCourseSearchProps {
  value: string;
  onChange: (value: string) => void;
  onSelectCourse: (courseId: string, title: string) => void;
}

export function SmartCourseSearch({ value, onChange, onSelectCourse }: SmartCourseSearchProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [debounced, setDebounced] = useState(value);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), 180);
    return () => clearTimeout(id);
  }, [value]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ['courses', 'suggest', debounced.trim()],
    queryFn: () => backendApi.admin.suggestCourses(debounced),
    enabled: open,
    staleTime: 15_000,
  });

  const courses = data?.courses ?? [];
  const categories = data?.categories ?? [];
  const lessons = data?.lessons ?? [];

  type SuggestionAction =
    | { kind: 'course'; id: string; title: string }
    | { kind: 'category'; category: string }
    | { kind: 'lesson'; courseId: string; title: string };

  const flatActions: SuggestionAction[] = [
    ...courses.map((c) => ({ kind: 'course' as const, id: c.id, title: c.title })),
    ...lessons.map((l) => ({ kind: 'lesson' as const, courseId: l.courseId, title: l.courseTitle })),
    ...categories.map((cat) => ({ kind: 'category' as const, category: cat })),
  ];

  const runAction = (action: SuggestionAction) => {
    setOpen(false);
    setActiveIndex(-1);
    if (action.kind === 'course') {
      onChange(action.title);
      onSelectCourse(action.id, action.title);
    } else if (action.kind === 'lesson') {
      onChange(action.title);
      onSelectCourse(action.courseId, action.title);
    } else {
      onChange(action.category);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search size={15} className="pointer-events-none absolute left-3 text-fg-tertiary" aria-hidden />
        <input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((prev) => (flatActions.length ? (prev + 1) % flatActions.length : -1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((prev) =>
                flatActions.length ? (prev <= 0 ? flatActions.length - 1 : prev - 1) : -1,
              );
            } else if (e.key === 'Enter' && activeIndex >= 0 && flatActions[activeIndex]) {
              e.preventDefault();
              runAction(flatActions[activeIndex]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          placeholder="Search courses (UI/UX, React, lesson)..."
          className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-8 text-body-sm text-fg placeholder:text-fg-tertiary focus:border-brand focus:outline-none"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              onChange('');
              setOpen(true);
            }}
            className="absolute right-2.5 rounded p-0.5 text-fg-tertiary hover:text-fg"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-line bg-canvas p-2 shadow-lg"
        >
          {isFetching && courses.length === 0 ? (
            <div className="px-3 py-2 text-caption text-fg-secondary">Searching database…</div>
          ) : courses.length === 0 && categories.length === 0 && lessons.length === 0 ? (
            <div className="px-3 py-2 text-caption text-fg-secondary">No matching courses or lessons found.</div>
          ) : (
            <div className="space-y-2">
              {courses.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                    {value.trim() ? 'Matching Courses' : 'Recent Courses'}
                  </div>
                  {courses.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => runAction({ kind: 'course', id: c.id, title: c.title })}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-body-sm transition ${
                        activeIndex === idx ? 'bg-surface-hover text-fg' : 'hover:bg-surface'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <BookOpen size={14} className="shrink-0 text-fg-brand" />
                        <span className="truncate font-medium text-fg">{c.title}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <Badge tone="neutral">{c.category}</Badge>
                        <span className="text-[11px] font-medium text-fg-secondary">
                          {c.priceCents > 0 ? formatNGN(c.priceCents / 100) : 'Free'}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {lessons.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                    Matching Lessons
                  </div>
                  {lessons.map((l, idx) => {
                    const globalIdx = courses.length + idx;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() =>
                          runAction({ kind: 'lesson', courseId: l.courseId, title: l.courseTitle })
                        }
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-body-sm transition ${
                          activeIndex === globalIdx ? 'bg-surface-hover' : 'hover:bg-surface'
                        }`}
                      >
                        <PlayCircle size={14} className="shrink-0 text-accent-blue" />
                        <span className="truncate">
                          <strong className="text-fg">{l.title}</strong>{' '}
                          <span className="text-caption text-fg-secondary">in {l.courseTitle}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {categories.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-fg-tertiary">
                    Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => runAction({ kind: 'category', category: cat })}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-caption font-medium text-fg hover:border-brand"
                      >
                        <Tag size={11} />
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
