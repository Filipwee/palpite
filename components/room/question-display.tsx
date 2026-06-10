import { Card, CardContent } from "@/components/ui/card";

/** Exibe a pergunta da rodada, grande e legível (DS-001 Tela Jogador 2b). */
export function QuestionDisplay({ question }: { question: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-400">
        Pergunta
      </span>
      <Card className="pc-accent-bar overflow-hidden border-accent/40 bg-gradient-to-br from-accent/[0.08] to-primary/[0.06]">
        <CardContent className="py-6">
          <p className="font-extrabold leading-snug text-primary-900 [font-size:clamp(1.25rem,4.5vw,1.625rem)] [text-shadow:0_0_18px_rgba(43,229,106,0.25)]">
            {question}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
