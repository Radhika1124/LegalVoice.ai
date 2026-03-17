'use client';

import Link from 'next/link';
import { 
  FaFileAlt, 
  FaUserTie, 
  FaRobot, 
  FaShieldAlt, 
  FaClock, 
  FaArrowRight, 
  FaCode,
  FaBalanceScale
} from 'react-icons/fa';
import { motion } from 'framer-motion';
import MiniChatBot from './components/MiniChatBot';
import HomeChatBar from './components/HomeChatBar';

export default function Home() {
  const fadeInUp = {
    hidden: { opacity: 0, y: 20 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: {
        duration: 0.6
      }
    }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const iconVariants = {
    hidden: { scale: 0, rotate: -180 },
    visible: { 
      scale: 1, 
      rotate: 0,
      transition: {
        type: "spring",
        stiffness: 260,
        damping: 20
      }
    }
  };

  const buttonVariants = {
    hover: { 
      scale: 1.05,
      boxShadow: "0 0 15px var(--primary)"
    },
    tap: { scale: 0.98 }
  };

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-r from-[#120e33] via-[#1e1654] to-[#0c2157] text-white relative overflow-hidden py-24">
        <div className="absolute inset-0 z-0 overflow-hidden">
          {/* Background SVG pattern */}
          <svg className="absolute top-0 left-0 w-full h-full opacity-[0.15]" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <radialGradient id="grid-gradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                <stop offset="0%" stopColor="#fff" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
            </defs>
            <g stroke="url(#grid-gradient)" strokeWidth="0.5">
              {[...Array(12)].map((_, i) => (
                <line key={`h-${i}`} x1="0" y1={i * 8.33} x2="100" y2={i * 8.33} />
              ))}
              {[...Array(12)].map((_, i) => (
                <line key={`v-${i}`} x1={i * 8.33} y1="0" x2={i * 8.33} y2="100" />
              ))}
            </g>
          </svg>
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <motion.div 
            className="max-w-3xl mx-auto text-center"
            initial="hidden"
            animate="visible"
            variants={fadeInUp}
          >
            <motion.div
              className="w-24 h-24 bg-white bg-opacity-[0.1] backdrop-blur-md rounded-full mx-auto mb-8 flex items-center justify-center"
              variants={iconVariants}
              initial="hidden"
              animate="visible"
            >
              <FaBalanceScale className="w-12 h-12 text-white" />
            </motion.div>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 drop-shadow-lg">
              Legal Documentation <br />
              <span className="text-[color:var(--accent)]">Powered by AI</span>
            </h1>
            <p className="text-xl mb-8 text-white text-opacity-[0.8]">
              Create, manage, and get expert legal advice all in one place.<br />
              <span className="text-white font-bold">Just ask and we'll handle the complexities.</span>
            </p>
            
            {/* New Chat Bar */}
            <div className="mb-12">
              <HomeChatBar />
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <motion.div
                variants={buttonVariants}
                whileHover="hover"
                whileTap="tap"
              >
                <Link
                  href="/auth/register"
                  className="bg-[color:var(--accent)] text-white px-8 py-4 rounded-lg font-bold hover:bg-opacity-[0.9] transition-colors inline-flex items-center shadow-[0_0_15px_rgba(255,42,127,0.3)]"
                >
                  Get Started <FaArrowRight className="ml-2" />
                </Link>
              </motion.div>
              <motion.div
                variants={buttonVariants}
                whileHover="hover"
                whileTap="tap"
              >
                <Link
                  href="/consultations"
                  className="bg-transparent border-2 border-[#4e5183] text-white px-8 py-4 rounded-lg font-bold hover:bg-white hover:bg-opacity-[0.05] transition-colors"
                >
                  Book Consultation
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-[#0a0c20]">
        <div className="container mx-auto px-4">
          <motion.h2 
            className="text-3xl font-bold text-center mb-4 text-[color:var(--foreground)]"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            Why Choose LegalVoice.AI?
          </motion.h2>
          <motion.p
            className="text-center mb-12 text-[color:var(--foreground)] text-opacity-[0.8] max-w-2xl mx-auto"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            Our AI-powered platform simplifies complex legal processes and brings legal services to your fingertips.
          </motion.p>
          
          <motion.div 
            className="grid grid-cols-1 md:grid-cols-3 gap-8"
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
          >
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaFileAlt className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">Smart Document Creation</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Generate legal documents with AI assistance. Save time and ensure accuracy.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaUserTie className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">Expert Consultations</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Connect with experienced lawyers for personalized legal advice.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaRobot className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">AI Assistant</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Get instant answers to legal questions with our AI-powered assistant.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaShieldAlt className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">Secure & Private</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Your data is protected with enterprise-grade security measures.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaClock className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">24/7 Access</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Access your documents and get legal help anytime, anywhere.
              </p>
            </motion.div>
            
            <motion.div variants={fadeInUp} className="card hover:border-[color:var(--accent)] transition-colors">
              <div className="w-16 h-16 bg-[#1c1f36] rounded-lg flex items-center justify-center mb-6">
                <FaCode className="w-8 h-8 text-[color:var(--accent)]" />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-[color:var(--foreground)]">Voice Commands</h3>
              <p className="text-[color:var(--foreground)] text-opacity-[0.7]">
                Interact with our platform using natural voice commands for a hands-free experience.
              </p>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-b from-[#0f1129] to-[#07081a]">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-3xl mx-auto"
          >
            <h2 className="text-4xl font-bold mb-6 text-[color:var(--foreground)]">Ready to Get Started?</h2>
            <p className="text-xl text-[color:var(--foreground)] text-opacity-[0.8] mb-8">
              Join thousands of users who trust LegalVoice.AI for their legal documentation needs.
            </p>
            <motion.div
              variants={buttonVariants}
              whileHover="hover"
              whileTap="tap"
            >
              <Link
                href="/auth/register"
                className="bg-[color:var(--accent)] text-white px-10 py-4 rounded-lg font-bold hover:bg-opacity-[0.9] inline-flex items-center shadow-[0_0_20px_rgba(255,42,127,0.3)]"
              >
                Create Your Account <FaArrowRight className="ml-2" />
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Mini Chat Bot */}
      <MiniChatBot />
    </div>
  );
}
