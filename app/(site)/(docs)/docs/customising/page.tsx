import type { Metadata } from "next"
import Link from "next/link"

import { CodeBlock } from "@/components/site/code-block"
import { InstallCommand } from "@/components/site/install-command"

export const metadata: Metadata = {
  title: "Customising",
  description: "Change the words, the language, the colours and the motion of a BipsUI component, and update it later.",
}

const SECTIONS = [
  { id: "words", title: "Words and other languages" },
  { id: "numbers", title: "Numbers, dates and direction" },
  { id: "colours", title: "Colours and shape" },
  { id: "motion", title: "Motion" },
  { id: "forms", title: "Forms and refs" },
  { id: "updates", title: "Updating" },
]

export default function CustomisingPage() {
  return (
    <article className="max-w-2xl pt-6 lg:pt-0">
      <header className="mb-10">
        <div className="text-sm text-muted-foreground">Getting started</div>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight">Customising</h1>
        <p className="mt-2 text-pretty text-muted-foreground">
          The files are in your project, so nothing is out of reach. Props cover what changes from one screen to the
          next; for what is the same everywhere, edit the file.
        </p>
      </header>

      <div className="space-y-12">
        <Section {...SECTIONS[0]}>
          <p>
            The words a component says, such as <Code>Not enough ETH</Code> or <Code>Couldn&apos;t get a rate</Code>,
            are written where they are shown. Change them in place. For an app in several languages, call your own
            translation function there:
          </p>
          <CodeBlock
            title="components/ui/code-input.tsx"
            code={`const t = useTranslations("code-input") // next-intl, react-i18next, Lingui…

<button type="button" onClick={resend}>
  {t("resend")}
</button>`}
          />
          <p>
            Labels that belong to one screen, such as <Code>label</Code>, <Code>hint</Code> or{" "}
            <Code>continueLabel</Code>, are props.
          </p>
        </Section>

        <Section {...SECTIONS[1]}>
          <p>
            Components that show money or dates take a <Code>locale</Code>. It decides the grouping, the decimal mark,
            the side the symbol goes on and the names of months, countries and currencies. What they give back never
            changes with it: amounts are always plain decimal strings.
          </p>
          <CodeBlock
            code={`// 1234.5 reads 1.234,5 € in German.
<MoneyInput currency="EUR" locale="de-DE" value="1234.5" />

<TransactionList locale="fr-FR" timeZone="Europe/Paris" transactions={rows} />`}
          />
          <p>
            In a page with <Code>dir=&quot;rtl&quot;</Code> the layout mirrors. Amounts, card numbers, addresses and
            charts keep their direction, as people read them.
          </p>
        </Section>

        <Section {...SECTIONS[2]}>
          <p>
            Everything is drawn with your shadcn tokens, so a theme change reaches every component. Corners follow{" "}
            <Code>--radius</Code>: at <Code>0</Code>, cards, buttons and bars are all square. See it in five{" "}
            <Link href="/docs/themes" className="font-medium text-foreground underline underline-offset-4">
              themes
            </Link>
            . Three more tokens carry meaning, and you can set them like the others:
          </p>
          <CodeBlock
            title="globals.css"
            code={`:root {
  --positive: oklch(0.525 0.14 155); /* money in, a rise, done */
  --negative: oklch(0.56 0.2 25);  /* a fall, a problem */
  --warning: oklch(0.72 0.16 70);  /* worth a second look */
}`}
          />
          <p>
            Buttons and chips are pills because the largest step of the scale is rounder than they are tall. A project
            set up before shadcn had <Code>--radius-2xl</Code>, <Code>3xl</Code> and <Code>4xl</Code> keeps
            Tailwind&apos;s fixed sizes for those: copy the scale from{" "}
            <a
              href="https://ui.shadcn.com/docs/theming"
              className="font-medium text-foreground underline underline-offset-4"
            >
              shadcn&apos;s theming page
            </a>{" "}
            and they follow too.
          </p>
          <p>
            <Code>className</Code> goes to the outer element, or to the button of a picker, and wins over the
            component&apos;s own classes.
          </p>
        </Section>

        <Section {...SECTIONS[3]}>
          <p>
            Curves, durations and springs come from one file, <Code>lib/motion-presets.ts</Code>. Change a value there
            and everything follows. For people who ask their device for less motion, things fade in place instead of
            moving; what is done from the keyboard doesn&apos;t animate at all.
          </p>
        </Section>

        <Section {...SECTIONS[4]}>
          <p>
            Fields take a <Code>name</Code> and submit what your server wants: an IBAN without spaces, an amount as{" "}
            <Code>1234.5</Code>, the address behind a name. They go back to their first value when the form is reset.
          </p>
          <CodeBlock
            code={`<form action={pay}>
  <IbanInput name="iban" required />
  <MoneyInput name="amount" currency="EUR" />
</form>`}
          />
          <p>
            <Code>ref</Code>, <Code>id</Code>, <Code>data-*</Code> and the other native props go to the element you
            would expect: the input of a field, the button of a picker, the outer element of a card.
          </p>
        </Section>

        <Section {...SECTIONS[5]}>
          <p>
            There is no package to bump. To see what changed in a component since you added it, ask the CLI for the
            difference with your file, then take what you want:
          </p>
          <InstallCommand args="add @bipsui/swap-widget --diff" />
          <p>
            Adding it again writes over your copy, after asking, so commit first. New to this? Start with the{" "}
            <Link href="/docs/installation" className="font-medium text-foreground underline underline-offset-4">
              installation
            </Link>
            .
          </p>
        </Section>
      </div>
    </article>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="scroll-mt-20 text-lg leading-7 font-semibold tracking-tight">
        {title}
      </h2>
      <div className="mt-3 space-y-4 text-sm leading-6 text-muted-foreground">{children}</div>
    </section>
  )
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-[13px] text-foreground">{children}</code>
}
