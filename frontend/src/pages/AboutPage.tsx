export default function AboutPage() {
  return (
    <main className="min-h-screen bg-dark-900 pt-24 pb-20">
      <section className="max-w-7xl mx-auto px-6 mb-16">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-dark-800 p-10 md:p-16 lg:p-20 border border-white/5 shadow-2xl glass-light flex flex-col items-center">
          {/* Decorative ambient glows */}
          <div className="absolute -top-[50%] -right-[20%] w-[80%] h-[150%] bg-gold-400/10 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute -bottom-[50%] -left-[20%] w-[60%] h-[120%] bg-accent-emerald/5 rounded-full blur-[100px] pointer-events-none" />

          <div className="relative z-10 text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gold-500/10 border border-gold-500/20 mb-8 mx-auto">
              <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
              <p className="text-gold-400 text-[10px] uppercase tracking-[0.2em] font-bold">
                Our Story
              </p>
            </div>
            
            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-bold text-cream-50 mb-6 leading-[1.1] tracking-tight">
              Crafting Your
              <br />
              <span className="text-gold-gradient relative inline-block mt-2">
                Dream Spaces
                <svg className="absolute w-full h-3 -bottom-1 left-0 text-gold-500/30" viewBox="0 0 100 10" preserveAspectRatio="none">
                  <path d="M0 5 Q 50 10 100 5" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              </span>
            </h1>
            
            <p className="text-cream-200/60 text-lg md:text-xl leading-relaxed font-light mt-8">
              At Luxe Interiors, we believe that your environment profoundly shapes your well-being.
              Our mission is to bring exquisite, world-renowned interior design concepts directly to your fingertips.
            </p>

            <p className="text-cream-200/60 text-lg md:text-xl leading-relaxed font-light mt-6">
              With our cutting-edge AI Visualizer and hand-curated catalog, we bridge the gap between imagination and reality, helping you transform ordinary houses into extraordinary homes.
            </p>
          </div>
        </div>
      </section>

      {/* Core Values Section */}
      <section className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          <div className="gold-ring bg-dark-800 border border-white/5 rounded-2xl relative overflow-hidden transition-all duration-700 hover:bg-dark-700/40 hover:shadow-[0_0_30px_rgba(212,168,83,0.15)] group flex flex-col">
             <div className="absolute top-0 right-0 w-48 h-48 bg-gold-400/0 rounded-full blur-[50px] group-hover:bg-gold-400/10 transition-all duration-700 pointer-events-none" />
             <div className="relative z-10 flex flex-col flex-1" style={{ padding: '2.5rem' }}>
               <h3 className="font-display text-2xl font-bold text-cream-50 mb-4 group-hover:text-gold-300 transition-colors duration-500 ml-1">Innovation</h3>
               <p className="text-cream-300/60 leading-relaxed text-sm">
                 Leveraging state-of-the-art AI technology to visualize concepts in real-time, pushing the boundaries of what's possible in interior design.
               </p>
             </div>
          </div>

          <div className="gold-ring bg-dark-800 border border-white/5 rounded-2xl relative overflow-hidden transition-all duration-700 hover:bg-dark-700/40 hover:shadow-[0_0_30px_rgba(212,168,83,0.15)] group flex flex-col">
             <div className="absolute top-0 right-0 w-48 h-48 bg-gold-400/0 rounded-full blur-[50px] group-hover:bg-gold-400/10 transition-all duration-700 pointer-events-none" />
             <div className="relative z-10 flex flex-col flex-1" style={{ padding: '2.5rem' }}>
               <h3 className="font-display text-2xl font-bold text-cream-50 mb-4 group-hover:text-gold-300 transition-colors duration-500 ml-1">Elegance</h3>
               <p className="text-cream-300/60 leading-relaxed text-sm">
                 A commitment to timeless aesthetics, offering a curated selection of designs that exude sophistication and premium quality.
               </p>
             </div>
          </div>

          <div className="gold-ring bg-dark-800 border border-white/5 rounded-2xl relative overflow-hidden transition-all duration-700 hover:bg-dark-700/40 hover:shadow-[0_0_30px_rgba(212,168,83,0.15)] group flex flex-col">
             <div className="absolute top-0 right-0 w-48 h-48 bg-gold-400/0 rounded-full blur-[50px] group-hover:bg-gold-400/10 transition-all duration-700 pointer-events-none" />
             <div className="relative z-10 flex flex-col flex-1" style={{ padding: '2.5rem' }}>
               <h3 className="font-display text-2xl font-bold text-cream-50 mb-4 group-hover:text-gold-300 transition-colors duration-500 ml-1">Personalization</h3>
               <p className="text-cream-300/60 leading-relaxed text-sm">
                 Every space is unique, and so is our approach. We empower you to tailor designs to match your distinct style and vision.
               </p>
             </div>
          </div>
        </div>
      </section>
    </main>
  );
}
