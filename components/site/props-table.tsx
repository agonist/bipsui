import type { PropDoc } from "@/content/docs"

/** `required` names the props that have to be given; the page reads them from the component's source. */
export function PropsTable({ title, props, required = [] }: { title: string; props: PropDoc[]; required?: string[] }) {
  return (
    <div className="space-y-3">
      <h3 className="font-mono text-sm font-medium">{title}</h3>
      <ul className="divide-y rounded-2xl border bg-card sm:hidden">
        {props.map((prop) => (
          <li key={prop.name} className="space-y-1.5 px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <code className="font-mono text-[13px] font-medium">{prop.name}</code>
              {required.includes(prop.name) && <Required />}
              <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs [overflow-wrap:anywhere]">
                {prop.type}
              </code>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">{prop.description}</p>
            {prop.default && (
              <p className="text-xs text-muted-foreground">
                Default <code className="font-mono">{prop.default}</code>
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl border bg-card sm:block">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">Prop</th>
              <th className="px-4 py-2.5 font-medium">Type</th>
              <th className="px-4 py-2.5 font-medium">Default</th>
            </tr>
          </thead>
          <tbody>
            {props.map((prop) => (
              <tr key={prop.name} className="border-b align-top last:border-b-0">
                <td className="px-4 py-3">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <code className="font-mono text-[13px] font-medium">{prop.name}</code>
                    {required.includes(prop.name) && <Required />}
                  </span>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{prop.description}</p>
                </td>
                <td className="px-4 py-3">
                  <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs">{prop.type}</code>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{prop.default ?? "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Required() {
  return <span className="text-xs text-muted-foreground">required</span>
}
