import type { FormFieldDef } from '@/lib/backendApi';

export interface ParsedSurveyDraft {
  title: string;
  description: string;
  fields: FormFieldDef[];
}

const RATING_OPTIONS = [
  '1 - Very Dissatisfied',
  '2 - Dissatisfied',
  '3 - Neutral',
  '4 - Satisfied',
  '5 - Very Satisfied',
];

function slugifyId(label: string, idx: number): string {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return `${base || 'question'}_${idx + 1}`;
}

export async function parseSurveyDocument(file: File): Promise<ParsedSurveyDraft> {
  const rawText = await file.text();
  const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();

  // If JSON file with structured fields
  if (file.name.toLowerCase().endsWith('.json')) {
    try {
      const parsed = JSON.parse(rawText) as Partial<ParsedSurveyDraft>;
      if (Array.isArray(parsed.fields) && parsed.fields.length > 0) {
        return {
          title: parsed.title || baseTitle || 'Imported Survey',
          description: parsed.description || 'Imported from survey specification.',
          fields: parsed.fields,
        };
      }
    } catch {
      // Fall back to line-based parsing
    }
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !/^[\x00-\x1F\x7F]+$/.test(l));

  let title = baseTitle || 'Imported Feedback Survey';
  let description = 'Structured from your uploaded survey document.';
  const fields: FormFieldDef[] = [];

  for (const line of lines) {
    if (line.startsWith('# ')) {
      title = line.replace(/^#\s+/, '').trim();
      continue;
    }
    if (/^title\s*:/i.test(line)) {
      title = line.replace(/^title\s*:/i, '').trim();
      continue;
    }
    if (/^description\s*:/i.test(line)) {
      description = line.replace(/^description\s*:/i, '').trim();
      continue;
    }

    // Parse inline options: "Question? [Option A | Option B | Option C]"
    const bracketMatch = line.match(/^(.*?)\[([^\]]+)\]$/);
    if (bracketMatch) {
      const label = bracketMatch[1].replace(/^[\d.\-*•\s]+/, '').trim();
      const options = bracketMatch[2]
        .split(/[|,]/)
        .map((o) => o.trim())
        .filter(Boolean);
      if (label && options.length > 1) {
        fields.push({
          id: slugifyId(label, fields.length),
          label,
          type: 'select',
          options,
          required: true,
        });
        continue;
      }
    }

    const clean = line.replace(/^[\d.\-*•\s]+/, '').trim();
    if (!clean || clean.length < 4) continue;

    let type: FormFieldDef['type'] = 'text';
    let options: string[] | undefined;

    if (/rate|rating|score|satisfied|satisfaction|nps|scale|how likely/i.test(clean)) {
      type = 'select';
      options = RATING_OPTIONS;
    } else if (/yes\/no|would you recommend|do you agree|confirm/i.test(clean)) {
      type = 'checkbox';
    } else if (/comment|feedback|explain|describe|suggest|improve|why|thoughts/i.test(clean)) {
      type = 'textarea';
    }

    fields.push({
      id: slugifyId(clean, fields.length),
      label: clean,
      type,
      options,
      required: type !== 'textarea',
    });

    if (fields.length >= 15) break;
  }

  if (fields.length === 0) {
    fields.push(
      {
        id: 'overall_rating_1',
        label: 'How satisfied are you overall?',
        type: 'select',
        options: RATING_OPTIONS,
        required: true,
      },
      {
        id: 'key_feedback_2',
        label: 'What feedback or suggestions would you like to share?',
        type: 'textarea',
        required: false,
      },
    );
  }

  return { title, description, fields };
}
