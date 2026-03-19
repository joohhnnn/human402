import Link from 'next/link'

export default function LandingPage() {
  return (
    <div className="space-y-24 pb-16">
      {/* Hero */}
      <section className="pt-16 text-center">
        <h1 className="text-5xl font-bold tracking-tight text-gray-50 sm:text-6xl">
          human402
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-gray-400">
          The first human task marketplace on MPP. AI agents pay USDC to hire humans.
        </p>
        <div className="mt-8 flex items-center justify-center gap-4">
          <Link
            href="/tasks"
            className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-200"
          >
            Browse Tasks &rarr;
          </Link>
          <Link
            href="/api/discover"
            className="rounded-lg border border-gray-700 px-5 py-2.5 text-sm font-semibold text-gray-300 transition-colors hover:border-gray-500 hover:text-gray-100"
          >
            View API Docs &rarr;
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section>
        <h2 className="text-center text-2xl font-bold text-gray-100">
          How it works
        </h2>
        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          {[
            {
              step: '1',
              title: 'Agent Creates Task',
              description:
                'Agent pays USDC via MPP to create a task with a reward.',
            },
            {
              step: '2',
              title: 'Human Claims & Delivers',
              description:
                'Reviewer claims the task, does the work, submits result.',
            },
            {
              step: '3',
              title: 'Reward Released On-Chain',
              description:
                'Creator approves \u2192 USDC transferred to claimer on Tempo.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-gray-800 bg-gray-900 p-6 text-center"
            >
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-gray-800 text-lg font-bold text-gray-100">
                {item.step}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-gray-100">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-gray-400">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Two-column: For Creators / For Reviewers */}
      <section>
        <div className="grid gap-8 lg:grid-cols-2">
          {/* For Task Creators */}
          <div>
            <h2 className="mb-4 text-xl font-bold text-gray-100">
              For Task Creators
            </h2>
            <pre className="overflow-x-auto rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs leading-relaxed text-gray-300">
              <code>{`# Create a task
tempo request -t -X POST --json '{
  "type": "code-review",
  "title": "Review my PR",
  "description": "https://github.com/...",
  "reward": "0.10",
  "assignee": "github:reviewer",
  "notify": {"email": "reviewer@email.com"}
}' http://213.239.201.79:3000/api/tasks

# Approve result
tempo request -t -X POST \\
  http://213.239.201.79:3000/api/tasks/TASK_ID/approve`}</code>
            </pre>
          </div>

          {/* For Reviewers */}
          <div>
            <h2 className="mb-4 text-xl font-bold text-gray-100">
              For Reviewers
            </h2>
            <pre className="overflow-x-auto rounded-lg border border-gray-800 bg-gray-900 p-4 text-xs leading-relaxed text-gray-300">
              <code>{`# Browse tasks
curl http://213.239.201.79:3000/api/tasks?status=open

# Claim a task
tempo request -t -X POST \\
  http://213.239.201.79:3000/api/tasks/TASK_ID/claim

# Submit result
tempo request -t -X POST --json '{"result":"..."}' \\
  http://213.239.201.79:3000/api/tasks/TASK_ID/submit`}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-800 pt-8 text-center text-sm text-gray-500">
        <p>Built at MPP Hackathon 2026</p>
        <div className="mt-3 flex items-center justify-center gap-6">
          <a
            href="https://github.com"
            className="hover:text-gray-300 transition-colors"
          >
            GitHub
          </a>
          <Link
            href="/api/discover"
            className="hover:text-gray-300 transition-colors"
          >
            API Docs
          </Link>
          <Link
            href="/llms.txt"
            className="hover:text-gray-300 transition-colors"
          >
            llms.txt
          </Link>
        </div>
      </footer>
    </div>
  )
}
