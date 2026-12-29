import Navbar from "@/components/shadcn-space/pages/careers-01/layout/navigation";
import HeroSection from "@/components/shadcn-space/pages/careers-01/hero";
import ProcessSection from "@/components/shadcn-space/pages/careers-01/process";
import PositionsSection from "@/components/shadcn-space/pages/careers-01/positions";
import FaqSection from "@/components/shadcn-space/pages/careers-01/faq";
import CTASection from "@/components/shadcn-space/pages/careers-01/cta";
import Footer from "@/components/shadcn-space/pages/careers-01/layout/footer";

export default function CareersPage() {
    return (
        <>
            <Navbar />
            <main>
                <HeroSection />
                <ProcessSection />
                <PositionsSection />
                <FaqSection />
                <CTASection />
            </main>
            <Footer />
        </>
    );
}
