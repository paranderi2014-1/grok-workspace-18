import { createFileRoute } from "@tanstack/react-router";
import { Nav } from "@/components/lexia/nav";
import { Hero } from "@/components/lexia/hero";
import { Dashboard } from "@/components/lexia/dashboard";
import { Stats } from "@/components/lexia/stats";
import { Ecosystem } from "@/components/lexia/ecosystem";
import { About, Contact, Testimonials } from "@/components/lexia/story";
import { Legal } from "@/components/lexia/legal";
import { Cta, Footer } from "@/components/lexia/close";
import { useReveal } from "@/components/lexia/reveal";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  useReveal();
  return (
    <main>
      <Nav />
      <Hero />
      <Dashboard />
      <Stats />
      <Ecosystem />
      <About />
      <Testimonials />
      <Legal />
      <Contact />
      <Cta />
      <Footer />
    </main>
  );
}
