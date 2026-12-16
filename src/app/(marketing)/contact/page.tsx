import { Mail, MessageCircle, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ContactForm } from "@/components/marketing/contact-form";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Contact",
  description: "Talk to the StockPilot AI team. Send your product list or shelf count and we will map it for you.",
  path: "/contact",
  image: "/og/contact.png",
});

export default function ContactPage() {
  return (
    <section className="py-16">
      <div className="container-page grid gap-10 md:grid-cols-[1.1fr_0.9fr]">
        <div data-reveal>
          <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Talk to a <span className="text-shimmer">human</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Questions about migration, multi-branch inventory or a local payment provider? Send a note and we will reply
            within one business day.
          </p>
          <div className="mt-8">
            <ContactForm />
          </div>
        </div>
        <div className="space-y-4">
          <Card className="hover-group">
            <CardHeader>
              <CardTitle>Support channels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex gap-3">
                <span className="icon-tile"><Mail className="mt-0.5 h-4 w-4 text-primary" /></span>
                <div>
                  <p className="font-medium">Email</p>
                  <p className="text-muted-foreground">support@stockpilotai.trade</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="icon-tile"><MessageCircle className="mt-0.5 h-4 w-4 text-primary" /></span>
                <div>
                  <p className="font-medium">In-app support</p>
                  <p className="text-muted-foreground">Signed-in customers can open a ticket with full context — no email ping-pong.</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="icon-tile"><Clock className="mt-0.5 h-4 w-4 text-primary" /></span>
                <div>
                  <p className="font-medium">Hours</p>
                  <p className="text-muted-foreground">Monday–Friday, 09:00–18:00 UTC. Professional plan: priority queue.</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Already a customer?</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Open a ticket from Support inside your dashboard so we can see your business context and recent automation runs.
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
