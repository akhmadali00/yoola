import { CopyButton } from "@/components/CopyButton";
import { PresentationForm } from "@/components/PresentationForm";
import { ACCESS_LABEL, getPresentations } from "@/lib/presentations";
import { shortDate } from "@/lib/tz";
import { presentationDeleteAction } from "./actions";

export default async function Taqdimotlar() {
  const list = await getPresentations();
  const slides = list.reduce((a, p) => a + p.slides, 0);
  return (
    <div className="stack">
      <h1>Taqdimotlar</h1>
      <div className="grid g3">
        <div className="card hero"><div className="label mut">Taqdimotlar</div><div className="big num">{list.length}</div></div>
        <div className="card"><div className="label">Jami slaydlar</div><div className="big num">{slides}</div></div>
        <div className="card"><div className="label">Ochiq havola</div><div className="big num">{list.filter((p) => p.access === "public").length}</div></div>
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card stack" style={{ gap: 10 }}>
          {list.length === 0 && <p className="mut">Hali taqdimot yo&apos;q. O&apos;ngdagi shakl orqali havolani qo&apos;shing.</p>}
          {list.map((p) => (
            <div key={p.id} className="tile stack" style={{ gap: 6 }}>
              <div className="row between"><b>{p.title}</b><span className="chip soft" style={{ background: "var(--card)" }}>{ACCESS_LABEL[p.access]}</span></div>
              <div className="mut" style={{ fontSize: 13 }}>{[p.project, p.slides ? `${p.slides} slayd` : "", shortDate(new Date(p.created_at))].filter(Boolean).join(" · ")}</div>
              <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                {p.url && <a className="btn acc sm" href={p.url} target="_blank" rel="noopener noreferrer">Ochish</a>}
                {p.url && <CopyButton text={p.url} />}
                <form action={presentationDeleteAction}><input type="hidden" name="id" value={p.id} /><button className="btn ghost sm">O&apos;chirish</button></form>
              </div>
            </div>
          ))}
        </div>
        <div className="card stack" style={{ gap: 12 }}>
          <h2>Taqdimot qo&apos;shish</h2>
          <PresentationForm />
          <p className="mut" style={{ margin: 0, fontSize: 13 }}>Taqdimotni Claude&apos;da yasab, havolasini shu yerga qo&apos;shasiz. Yoola o&apos;zi Claude bilan ulanmagan.</p>
        </div>
      </div>
    </div>
  );
}
