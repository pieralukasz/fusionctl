import { docsLlms } from "@/lib/source";

export const revalidate = false;

const preface = `> fusionctl: a Bun CLI that drives a running Autodesk Fusion session through the FusionBridge
> add-in (127.0.0.1:18765, token in ~/.config/fusionctl/token). Install with
> \`bun install -g github:pieralukasz/fusionctl\`, then \`fusionctl install\`, restart Fusion, \`fusionctl doctor\`.
> Rules for coding agents: https://fusionctl.lucaspiera.com/docs/agents
> (raw: https://github.com/pieralukasz/fusionctl/blob/main/AGENTS.md).
> All docs in one file: https://fusionctl.lucaspiera.com/llms-full.txt

`;

export async function GET() {
  return new Response(preface + (await docsLlms.index()), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
