import CurvedCards from "../../../components/curved-cards.jsx";
import Parallax from "../../../components/parallax.jsx";
import {
  BsSoundwave,
  BsArrowUpRight,
  BsArrowRight,
  BsPlayCircleFill,
  BsPlus,
} from "react-icons/bs";
import Image from "next/image.js";

const cards = [4, 5, 6, 7].map((n) => ({ image: `/assets/work/${n}.webp` }));
// ganti dengan foto wajah kalau ada
const avatars = [4, 5, 6, 7].map((n) => `/assets/work/${n}.webp`);
const menu = ["Features", "How it works", "Integrations", "Pricing"];

function Avatars({ list }) {
  return (
    <div className="flex items-center">
      {list.map((src) => (
        <span
          key={src}
          className="relative -mr-2 size-7 overflow-hidden rounded-full border-2 border-second3"
        >
          <Image
            src={src}
            alt=""
            fill
            sizes="28px"
            className="object-cover grayscale"
          />
        </span>
      ))}
      <span className="z-10 grid size-7 place-items-center rounded-full bg-second3 shadow">
        <BsPlus />
      </span>
    </div>
  );
}

const card =
  "parallax absolute z-20 flex w-44 flex-col gap-3 rounded-2xl bg-second3 p-4 shadow-2xl";

// animasi masuk. Sengaja di pembungkus biar nggak bentrok sama parallax
const keyframes = `
@keyframes naik { from { opacity: 0; transform: translateY(60%); } }
@keyframes turun { from { opacity: 0; transform: translateY(-60%); } }
@keyframes muncul-bawah { from { opacity: 0; transform: translateY(24px); } }
@keyframes dari-kiri { from { opacity: 0; transform: translateX(-80px); } }
@keyframes dari-kanan { from { opacity: 0; transform: translateX(80px); } }
@keyframes pudar { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .masuk { animation: none !important; } }
`;

function Masuk({ anim, delay = 0, klik = true, z, children }) {
  return (
    <div
      className={`masuk pointer-events-none absolute inset-0 ${klik ? "*:pointer-events-auto" : ""}`}
      style={{
        zIndex: z,
        animation: `${anim} 1.1s cubic-bezier(0.22, 1, 0.36, 1) ${delay}s backwards`,
      }}
    >
      {children}
    </div>
  );
}

export default function PinterestOne() {
  return (
    // fixed + z tinggi: nutupin navbar dari layout
    <div className="fixed inset-0 z-[999] bg-second3 text-primary">
      <style>{keyframes}</style>
      <Parallax className="relative h-full w-full overflow-hidden">
        {/* bg grid */}
        <svg
          aria-hidden="true"
          className="parallax [--depth:2] pointer-events-none absolute -top-10 -left-10 h-[calc(100%+5rem)] w-[calc(100%+5rem)] text-primary opacity-15"
        >
          <defs>
            <pattern
              id="grid-plus"
              x="50%"
              width="160"
              height="80"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M30 40H0 M50 40H80 M40 30V0 M40 50V80"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="4 4"
                fill="none"
              />
              <path
                d="M34 40H46 M40 34V46"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid-plus)" />
        </svg>

        {/* navbar */}
        <Masuk anim="turun" delay={0.9}>
          <header className="absolute inset-x-0 top-0 z-40 flex items-center justify-between px-[6%] py-5">
            <a href="#" className="text-xl font-bold tracking-tight">
              Mindly°
            </a>
            <nav className="absolute left-1/2 flex -translate-x-1/2 gap-1 rounded-full border border-primary/10 p-1 text-sm">
              {menu.map((item) => (
                <a
                  key={item}
                  href="#"
                  className="whitespace-nowrap rounded-full px-4 py-1.5 hover:bg-primary/5"
                >
                  {item}
                </a>
              ))}
            </nav>
            <a
              href="#"
              className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-second3"
            >
              Get the app <BsArrowUpRight />
            </a>
          </header>
        </Masuk>

        {/* judul + tombol */}
        <Masuk anim="muncul-bawah" delay={0.7}>
          <div className="parallax [--depth:10] absolute left-1/2 top-[11dvh] z-30 flex w-full max-w-3xl -translate-x-1/2 flex-col items-center text-center">
            <h1 className="font-instrument text-[min(5vw,11dvh)] leading-[0.85] tracking-tight">
              A clearer mind
              <span className="block italic">for a brighter you.</span>
            </h1>
            <p className="mt-5 max-w-md text-sm text-primary/60">
              Mindly helps you capture ideas, organize your thoughts, and stay
              focused — all in one beautiful space.
            </p>
            <div className="mt-5 flex gap-3 text-sm">
              <a
                href="#"
                className="flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-second3"
              >
                Get started free <BsArrowRight />
              </a>
              <a
                href="#"
                className="flex items-center gap-2 rounded-full border border-primary/10 bg-second3 px-5 py-2.5"
              >
                <BsPlayCircleFill className="text-lg" /> Watch video
              </a>
            </div>
          </div>
        </Masuk>

        {/* garis lengkung */}
        <Masuk anim="pudar" delay={1.8} klik={false}>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full text-primary/20"
          >
            <path
              d="M15 48 C16 60 25 65 33 66 M85 58 C83 68 75 72 70 72"
              fill="none"
              stroke="currentColor"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </Masuk>

        {/* foto utama */}
        <Masuk anim="naik" delay={0} klik={false} z={1}>
          {" "}
          <div className="parallax [--depth:8] absolute -bottom-16 left-1/2 z-[1] h-[65dvh] w-full max-w-2xl -translate-x-1/2">
            <Image
              alt="Orang memejamkan mata"
              src="/assets/pint-1.webp"
              fill
              priority
              className="object-contain object-bottom grayscale"
            />
          </div>
        </Masuk>

        {/* card muter */}
        <CurvedCards
          cards={cards}
          posisiY={0.3}
          className="parallax [--depth:5] text-primary motion-safe:animate-[turun-canvas_1.1s_cubic-bezier(0.22,1,0.36,1)_0.35s_backwards]"
        />

        {/* kartu kiri dan kanan */}
        <Masuk anim="dari-kiri" delay={1.2}>
          <div
            className={`${card} left-[8%] top-[28dvh] -rotate-6 [--depth:11]`}
          >
            <BsSoundwave className="text-2xl" />
            <p className="font-semibold leading-tight">
              Turn thoughts into progress.
            </p>
            <p className="text-xs text-primary/60">
              Capture, organise and do more.
            </p>
          </div>
        </Masuk>
        <Masuk anim="dari-kanan" delay={1.35}>
          <div
            className={`${card} right-[8%] top-[37dvh] rotate-6 [--depth:14]`}
          >
            <Avatars list={avatars.slice(0, 3)} />
            <p className="font-semibold leading-tight">
              Ideas, anytime, anywhere.
            </p>
            <p className="text-xs text-primary/60">
              Sync across all your devices.
            </p>
          </div>
        </Masuk>

        {/* stempel bulat */}
        <Masuk anim="pudar" delay={1.5} klik={false}>
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute right-[7%] top-[17dvh] size-20"
          >
            <path id="lingkar" d="M50 12 a38 38 0 1 1 -0.1 0" fill="none" />
            <text fontSize="8.5" letterSpacing="1.5" fill="currentColor">
              <textPath href="#lingkar">
                A MORE FOCUSED YOU — EVERYDAY —
              </textPath>
            </text>
            <path
              d="M50 36 L53 47 L64 50 L53 53 L50 64 L47 53 L36 50 L47 47Z"
              fill="currentColor"
            />
          </svg>
        </Masuk>

        {/* teks bawah */}
        <Masuk anim="muncul-bawah" delay={1.6} klik={false}>
          <div className="absolute bottom-[12dvh] left-[6%] z-20 flex flex-col gap-3 text-sm text-primary/60">
            <span className="h-px w-6 bg-primary/30" />
            <p>
              Trusted by 50,000+
              <br />
              creators worldwide.
            </p>
            <Avatars list={avatars} />
          </div>
          <p className="absolute bottom-[12dvh] right-[6%] z-20 text-sm text-primary/60">
            <span className="mb-2 block text-xl text-primary">✦</span>
            Less chaos.
            <br />
            More clarity.
          </p>
        </Masuk>
      </Parallax>
    </div>
  );
}
