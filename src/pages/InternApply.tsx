import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useSearchParams } from "react-router-dom";
import {
  GraduationCap,
  Send,
  Loader2,
  User,
  Mail,
  Phone,
  FileText,
  Briefcase,
  Link as LinkIcon,
  Upload,
  X,
} from "lucide-react";
import { Captcha } from "@/components/Captcha";
import { submitForm } from "@/lib/submit";
import { applicationSchema, positionOptions, MAX_RESUME_BYTES } from "../../shared/forms";

const InternApply = () => {
  const [searchParams] = useSearchParams();
  const requestedRole = searchParams.get("role");
  const preselectedRole = positionOptions.find(role => role === requestedRole) || "";

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    position: preselectedRole,
    college: "",
    graduationYear: "",
    portfolio: "",
    coverLetter: "",
  });

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [website, setWebsite] = useState("");

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(",")[1]); // Remove data:...;base64, prefix
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const maxSize = MAX_RESUME_BYTES;
      const allowedTypes = [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ];
      if (!allowedTypes.includes(file.type)) {
        setFeedback("Please upload a PDF or Word document.");
        e.target.value = "";
        return;
      }
      if (file.size > maxSize) {
        setFeedback("File size must be under 2 MB.");
        e.target.value = "";
        return;
      }
      setFeedback("");
      setResumeFile(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const parsed = applicationSchema.safeParse(formData);
    if (!parsed.success) { setFeedback(parsed.error.issues[0].message); return; }
    if (!resumeFile) { setFeedback("Please upload your resume."); return; }
    if (!captchaToken) { setFeedback("Complete the verification first."); return; }
    setIsSubmitting(true);
    setFeedback("");
    try {
      const resume = { name: resumeFile.name, type: resumeFile.type, base64: await fileToBase64(resumeFile) };
      await submitForm({ kind: "application", captchaToken, website, data: parsed.data, resume });
      setIsSubmitted(true);
      setResumeFile(null);
      setFormData({ fullName: "", email: "", phone: "", position: "", college: "", graduationYear: "", portfolio: "", coverLetter: "" });
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Application could not be submitted. Please try again.");
    } finally {
      setIsSubmitting(false);
      setCaptchaToken("");
      setCaptchaReset(v => v + 1);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      <Navbar />

      <section className="relative pt-36 pb-24 section-padding">
        {/* Background */}
        <div className="glow-orb-cyan w-[500px] h-[500px] -top-40 left-1/2 -translate-x-1/2 opacity-20" />
        <div className="glow-orb-purple w-[300px] h-[300px] top-40 right-0 opacity-15" />

        <div className="relative z-10 max-w-3xl mx-auto">
          {/* Header */}
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 glass-panel rounded-full px-5 py-2 mb-8">
              <GraduationCap className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground font-medium">
                Internship Application
              </span>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              Apply for an{" "}
              <span className="gradient-text">Internship</span>
            </h1>
            <p className="text-muted-foreground text-lg max-w-xl mx-auto">
              Fill out the form below and our team will review your application.
              We typically respond within 3–5 business days.
            </p>
          </div>

          {/* Success State */}
          {isSubmitted ? (
            <div className="glass-card text-center py-16 animate-fade-in-up">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-400/20 to-blue-500/20 flex items-center justify-center mx-auto mb-6">
                <Send className="w-8 h-8 text-cyan-400" />
              </div>
              <h2 className="text-2xl font-bold text-foreground mb-3">
                Application Submitted!
              </h2>
              <p className="text-muted-foreground max-w-md mx-auto mb-8">
                Thank you for your interest in joining TrioByte. We'll review
                your application and get back to you soon.
              </p>
              <a href="/careers" className="btn-primary inline-flex items-center gap-2">
                Back to Careers
              </a>
            </div>
          ) : (
            /* Form */
            <form onSubmit={handleSubmit} className="glass-card space-y-6">
              {/* Name & Email */}
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="apply-fullName" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <User className="w-4 h-4 text-cyan-400" />
                    Full Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="fullName"
                    maxLength={120}
                    id="apply-fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    required
                    placeholder="Your full name"
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="apply-email" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <Mail className="w-4 h-4 text-cyan-400" />
                    Email <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    maxLength={254}
                    id="apply-email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="your@email.com"
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                  />
                </div>
              </div>

              {/* Phone & Position */}
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="apply-phone" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-cyan-400" />
                    Phone Number <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    maxLength={25}
                    id="apply-phone"
                    value={formData.phone}
                    onChange={handleChange}
                    required
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="apply-position" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-cyan-400" />
                    Position <span className="text-red-400">*</span>
                  </label>
                  <select
                    name="position"
                  id="apply-position"
                    value={formData.position}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all appearance-none"
                  >
                    <option value="" disabled className="bg-background">
                      Select a position
                    </option>
                    {positionOptions.map((pos) => (
                      <option key={pos} value={pos} className="bg-background">
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* College & Graduation */}
              <div className="grid sm:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="apply-college" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-cyan-400" />
                    College / University <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="college"
                    maxLength={200}
                    id="apply-college"
                    value={formData.college}
                    onChange={handleChange}
                    required
                    placeholder="Your college name"
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                  />
                </div>
                <div>
                  <label htmlFor="apply-graduationYear" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-cyan-400" />
                    Graduation Year <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="graduationYear"
                    maxLength={4}
                    id="apply-graduationYear"
                    value={formData.graduationYear}
                    onChange={handleChange}
                    required
                    placeholder="e.g. 2026"
                    className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                  />
                </div>
              </div>

              {/* Portfolio */}
              <div>
                <label htmlFor="apply-portfolio" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                  <LinkIcon className="w-4 h-4 text-cyan-400" />
                  Portfolio / LinkedIn / GitHub
                </label>
                <input
                  type="url"
                  name="portfolio"
                  maxLength={500}
                  id="apply-portfolio"
                  value={formData.portfolio}
                  onChange={handleChange}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all"
                />
              </div>

              {/* Resume Upload */}
              <div>
                <label htmlFor="apply-resume" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-cyan-400" />
                  Upload Resume (PDF / Word){" "}
                  <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  {resumeFile ? (
                    <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-cyan-400/30 bg-cyan-400/5">
                      <FileText className="w-5 h-5 text-cyan-400 shrink-0" />
                      <span className="text-sm text-foreground truncate flex-1">
                        {resumeFile.name}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {(resumeFile.size / 1024).toFixed(0)} KB
                      </span>
                      <button
                        type="button"
                        aria-label="Remove resume"
                        onClick={() => setResumeFile(null)}
                        className="text-muted-foreground hover:text-red-400 transition-colors shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-2 px-4 py-8 rounded-xl border-2 border-dashed border-white/10 bg-white/5 cursor-pointer hover:border-cyan-400/30 hover:bg-cyan-400/5 transition-all">
                      <Upload className="w-8 h-8 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">
                        Click to upload your resume
                      </span>
                      <span className="text-xs text-muted-foreground/60">
                        PDF, DOC, DOCX — Max 2 MB
                      </span>
                      <input
                        type="file"
                        id="apply-resume"
                        aria-label="Upload resume"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handleFileChange}
                        className="sr-only"
                        required
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Cover Letter */}
              <div>
                <label htmlFor="apply-coverLetter" className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  Why do you want to intern at TrioByte?{" "}
                  <span className="text-red-400">*</span>
                </label>
                <textarea
                  name="coverLetter"
                  maxLength={5000}
                  id="apply-coverLetter"
                  value={formData.coverLetter}
                  onChange={handleChange}
                  required
                  rows={5}
                  placeholder="Tell us about yourself, your motivation, and what excites you about this role..."
                  className="w-full px-4 py-3 rounded-xl border border-white/10 bg-white/5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-cyan-400/50 focus:ring-1 focus:ring-cyan-400/20 transition-all resize-none"
                />
              </div>

              <div className="hidden" aria-hidden="true"><label htmlFor="apply-website">Website</label><input id="apply-website" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></div>
              <p className="text-sm text-muted-foreground">We use your application and resume for recruitment. <a href="/privacy-policy" className="underline">Privacy policy</a></p>
              <Captcha action="application" onToken={setCaptchaToken} resetKey={captchaReset} />
              <p role="status" aria-live="polite" className="text-sm">{feedback}</p>
              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting || !captchaToken}
                className="btn-primary w-full flex items-center justify-center gap-2 text-base py-4 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Submit Application
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default InternApply;
