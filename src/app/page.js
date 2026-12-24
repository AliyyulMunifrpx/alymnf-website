import AboutSection from "../../components/about-section.jsx";
import ContactSection from "../../components/contact-section.jsx";
import DescriptionSection from "../../components/description-section.jsx";
import HeroSection from "../../components/hero-section.jsx";
import GarisSection from "../../components/line-section.jsx";
import PricingSection from "../../components/pricing-section.jsx";
import SelectedWorkSection from "../../components/selected-work.jsx";
import ServicesSection from "../../components/service-section.jsx";
import RuangKartu from "../../components/ruang-kartu.jsx";
import Footer from "../../components/footer.jsx";
export default function Home() {
  return (
    // overflow-anchor:none = matiin scroll anchoring browser biar nggak loncat
    <main className="relative w-full bg-primary [overflow-anchor:none]">
      <HeroSection />
      <SelectedWorkSection />
      <DescriptionSection />
      <GarisSection />
      <ServicesSection />
      <RuangKartu>
        <AboutSection />
        <ContactSection />
        <Footer />
      </RuangKartu>
    </main>
  );
}
