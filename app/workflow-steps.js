import Link from 'next/link';

const steps = [
  { label: 'Load', href: '/load' },
  { label: 'Insights', href: '/insights' },
  { label: 'Pulse', href: '/pulse' },
  { label: 'Approve', href: '/approve' },
];

export default function WorkflowSteps({ active, upload = false, reportId }) {
  return <nav className="steps" aria-label="Workflow progress"><ol>
    {steps.map(({ label, href }, index) => {
      const title = <><span>{index + 1}</span>{label}</>;
      return <li key={label} aria-current={label === active ? 'step' : undefined}>
        {href && (!upload || label === 'Load') && label !== active && index < steps.findIndex((step) => step.label === active)
          ? <Link href={label === 'Load' ? (upload ? '/load?source=upload' : href) : reportId ? `${href}?report=${encodeURIComponent(reportId)}` : href}>{title}</Link> : title}
      </li>;
    })}
  </ol></nav>;
}
