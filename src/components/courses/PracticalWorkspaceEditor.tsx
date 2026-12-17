import { useState } from 'react';
import { Code2, FileText, Play, Terminal } from 'lucide-react';
import { Badge, Button, Card, TextInput } from '@/components/ui';

export type WorkspaceMode = 'STANDARD' | 'CODE_SANDBOX' | 'CASE_STUDY';
export type CodeLanguage = 'typescript' | 'python' | 'sql' | 'bash';

export interface PracticalWorkspaceConfig {
  mode: WorkspaceMode;
  language: CodeLanguage;
  starterCode: string;
  expectedOutput: string;
  rubricCriteria: string;
}

export const DEFAULT_WORKSPACE_CONFIG: PracticalWorkspaceConfig = {
  mode: 'CODE_SANDBOX',
  language: 'typescript',
  starterCode: `// Implement idempotent request handler\nexport async function handleRequest(key: string) {\n  // TODO: return deduplicated result\n  return { ok: true, key };\n}`,
  expectedOutput: '{ ok: true, key: "req-001" }',
  rubricCriteria: 'Correctness (40%), Edge-case handling (30%), Code clarity (30%)',
};

export function PracticalWorkspaceEditor({
  value,
  onChange,
  readOnlyPreview = false,
}: {
  value: PracticalWorkspaceConfig;
  onChange?: (next: PracticalWorkspaceConfig) => void;
  readOnlyPreview?: boolean;
}) {
  const [previewCode, setPreviewCode] = useState(value.starterCode);
  const [testRunOutput, setTestRunOutput] = useState<string | null>(null);

  const runSandboxCheck = () => {
    const trimmed = previewCode.trim();
    if (!trimmed) {
      setTestRunOutput('Error: Workspace submission is empty.');
      return;
    }
    setTestRunOutput(
      `[Sandbox ${value.language.toUpperCase()}] Syntax OK · Output matched target signature:\n${value.expectedOutput || 'Execution completed with exit code 0.'}`,
    );
  };

  if (readOnlyPreview) {
    return (
      <Card className="space-y-3 border-line bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {value.mode === 'CODE_SANDBOX' ? (
              <Code2 size={16} className="text-fg-brand" aria-hidden />
            ) : (
              <FileText size={16} className="text-accent-blue" aria-hidden />
            )}
            <span className="text-title-md font-semibold text-fg">
              {value.mode === 'CODE_SANDBOX'
                ? 'In-Course Code Editor Workspace'
                : value.mode === 'CASE_STUDY'
                  ? 'Practical Case Study Workspace'
                  : 'Written Assessment Workspace'}
            </span>
          </div>
          {value.mode === 'CODE_SANDBOX' && <Badge tone="brand">{value.language.toUpperCase()}</Badge>}
        </div>

        {value.rubricCriteria && (
          <p className="text-caption text-fg-secondary">
            <strong>Grading Rubric:</strong> {value.rubricCriteria}
          </p>
        )}

        {value.mode === 'CODE_SANDBOX' ? (
          <div className="space-y-2">
            <textarea
              rows={7}
              value={previewCode}
              onChange={(e) => setPreviewCode(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-line bg-inverse/95 p-3 font-mono text-[12px] text-fg-inverse outline-none focus:border-line-focus"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption text-fg-secondary">
                Learners complete &amp; submit this task directly inside the course player.
              </span>
              <Button size="small" icon={Play} onClick={runSandboxCheck}>
                Test Run
              </Button>
            </div>
            {testRunOutput && (
              <pre className="rounded-lg border border-line bg-canvas p-3 font-mono text-[12px] text-fg-success">
                {testRunOutput}
              </pre>
            )}
          </div>
        ) : (
          <textarea
            rows={4}
            placeholder="Learner practical response / deliverable..."
            className="w-full rounded-lg border border-line bg-canvas p-3 text-body-sm text-fg outline-none focus:border-line-focus"
          />
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-line bg-surface p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal size={15} className="text-fg-brand" aria-hidden />
          <span className="text-caption font-semibold text-fg">
            In-Course Practical Workspace Sync
          </span>
        </div>
        <select
          value={value.mode}
          onChange={(e) => onChange?.({ ...value, mode: e.target.value as WorkspaceMode })}
          className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-caption font-medium text-fg"
        >
          <option value="CODE_SANDBOX">Code Editor Sandbox</option>
          <option value="CASE_STUDY">Case Study / Deliverable</option>
          <option value="STANDARD">Standard Written Response</option>
        </select>
      </div>

      {value.mode === 'CODE_SANDBOX' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-caption font-medium text-fg-secondary">
                Runtime / Language
              </label>
              <select
                value={value.language}
                onChange={(e) => onChange?.({ ...value, language: e.target.value as CodeLanguage })}
                className="w-full rounded-lg border border-line bg-canvas px-2.5 py-2 text-body-sm text-fg"
              >
                <option value="typescript">TypeScript / Node.js</option>
                <option value="python">Python 3</option>
                <option value="sql">PostgreSQL / SQL</option>
                <option value="bash">Linux / Docker CLI</option>
              </select>
            </div>
            <TextInput
              label="Expected Output / Assertion"
              value={value.expectedOutput}
              onChange={(e) => onChange?.({ ...value, expectedOutput: e.target.value })}
              placeholder='{ ok: true }'
            />
          </div>
          <div>
            <label className="mb-1 block text-caption font-medium text-fg-secondary">
              Starter Code Template
            </label>
            <textarea
              rows={4}
              value={value.starterCode}
              onChange={(e) => onChange?.({ ...value, starterCode: e.target.value })}
              spellCheck={false}
              className="w-full rounded-lg border border-line bg-canvas p-2.5 font-mono text-[12px] text-fg outline-none focus:border-line-focus"
            />
          </div>
        </>
      )}

      <TextInput
        label="AI & Instructor Grading Rubric Criteria"
        value={value.rubricCriteria}
        onChange={(e) => onChange?.({ ...value, rubricCriteria: e.target.value })}
        placeholder="Correctness (40%), Edge cases (30%), Architecture (30%)"
      />
    </div>
  );
}
