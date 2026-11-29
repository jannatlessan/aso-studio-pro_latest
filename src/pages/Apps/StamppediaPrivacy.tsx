import React from 'react';
import { motion } from 'motion/react';
import { Lock, Eye, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer';
import SEO from '../../components/SEO';
import Nav from '../../components/Nav';

export default function StamppediaPrivacy() {
  return (
    <div className="min-h-screen bg-[#08080A] text-[#EDEDEF] selection:bg-primary/20">
      <SEO
        title="Privacy Policy | Stamppedia"
        description="Privacy policy and data security details for Stamppedia app."
        url="https://shaaddev.studio/apps/stamppedia/privacy"
      />

      <Nav />

      <main className="relative z-10 max-w-4xl mx-auto px-6 pt-36 pb-20">
        <Link to="/apps/stamppedia" className="inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-primary transition-colors mb-8">
          Stamppedia <span className="text-white/20">/</span> Privacy Policy
        </Link>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-12"
        >
          {/* Hero Section */}
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs font-semibold text-primary">
              Legal · Stamppedia
            </div>
            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white">
              Privacy <span className="text-primary">Policy.</span>
            </h1>
            <p className="text-white/60 text-lg max-w-2xl leading-relaxed">
              What happens to your stamp photos and collection when you use the app.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8 border-t border-white/10">
            {[
              { icon: Lock, label: "Encryption", desc: "Data transmitted over encrypted connections" },
              { icon: Eye, label: "Photos", desc: "Sent to AI for identification, not saved by our server" },
              { icon: FileText, label: "Collection", desc: "Saved stamps stay on your device" }
            ].map((item, idx) => (
              <div key={idx} className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 space-y-4 hover:border-primary/30 transition-all">
                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                  <item.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <div className="text-sm font-bold text-white mb-1">{item.label}</div>
                  <div className="text-xs text-white/50">{item.desc}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Privacy Content */}
          <div className="space-y-10 text-white/70">
            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 01. Overview
              </h2>
              <p className="leading-relaxed text-sm">
                This policy applies to the StampPedia (Stamp Identifier) mobile app by ShaadDev Studio. Last updated: 29 November 2026.
              </p>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 02. Photos used to identify a stamp
              </h2>
              <p className="leading-relaxed text-sm">
                When you scan a stamp, the photo you take or pick is resized and sent over an encrypted connection to our server (hosted on Cloudflare), which passes it to an AI provider to suggest what the stamp is. We use OpenRouter to reach the AI model, which is run by Google (Gemini on Google Cloud) or, as a backup, by Anthropic models hosted by Google Cloud or Amazon Web Services.
              </p>
              <p className="leading-relaxed text-sm">
                Our server does not save your photo or the result, and does not write them to logs. We ask these providers to use routes that do not keep your data or use it for training; their own policies also apply. Do not scan photos that contain personal information.
              </p>
              <p className="leading-relaxed text-sm">
                Names, details and values shown in the app are AI estimates from the photo. They are not an appraisal and are not based on live sales data.
              </p>
              <p className="leading-relaxed text-sm">
                Older versions of the app sent scan photos to our function on Google Cloud (Firebase), which used Google AI models. Please update to the latest version.
              </p>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 03. What stays on your phone
              </h2>
              <p className="leading-relaxed text-sm">
                Your saved stamps, their photos and your collection are stored on your device. You can delete a saved stamp in the app, or remove everything by clearing the app data or uninstalling it. Exporting or sharing happens only when you choose to.
              </p>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 04. Usage limits and purchases
              </h2>
              <p className="leading-relaxed text-sm">
                To prevent abuse, our server keeps a daily count of scans for each network address, stored only as a scrambled (salted and hashed) value together with a total. These counts are cleared daily. Like any web service, our hosting provider processes your IP address to deliver the request.
              </p>
              <p className="leading-relaxed text-sm">
                Purchases are handled by Google Play or the Apple App Store. We use RevenueCat to check subscription status; it receives purchase information and an app user identifier. We do not receive your card details. The app does not include advertising or analytics software.
              </p>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 05. Children and changes
              </h2>
              <p className="leading-relaxed text-sm">
                The app is not directed at children under 13. If we change this policy, we will update this page and the date above.
              </p>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.015] p-6">
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" /> 06. Contact Us
              </h2>
              <p className="leading-relaxed text-sm">
                If you have questions regarding data privacy:
              </p>
              <div className="rounded-xl bg-white/5 p-4 mt-4 border border-white/10 text-xs text-white">
                <strong>Email:</strong> rizwanrasheed046@gmail.com
              </div>
            </section>
          </div>
        </motion.div>
      </main>

      <Footer />
    </div>
  );
}
