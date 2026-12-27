import BgRel from "../../../components/incursion-bg.jsx";
import WaterFilter from "../../../components/water-filter.jsx";
import TeksCerita from "../../../components/teks-cerita.jsx";

const LAYAR = 6; // panjang scroll, makin besar makin pelan

export default function IncursionPage() {
  return (
    <div className="relative text-white">
      <div className="fixed -inset-3 z-0" style={{ filter: "url(#air)" }}>
        <BgRel target="cerita" />
      </div>
      <TeksCerita />
      <div id="cerita">
        {Array.from({ length: LAYAR }, (_, i) => (
          <div key={i} className="h-dvh" />
        ))}
      </div>
    </div>
  );
}
