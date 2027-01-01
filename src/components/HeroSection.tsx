import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  LayoutGrid,
  Shirt,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { CategoryId } from '../types';

interface HeroSectionProps {
  activeCategory: CategoryId;
  onSelectCategory: (cat: CategoryId) => void;
  onScrollToCatalog: () => void;
}

interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  eyebrow: string;
  title: string;
  ctaLabel: string;
  targetCategory: CategoryId;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'titular',
    image: 'hero/slide-titular.jpg',
    alt: 'Colección Titular La Banda 2025/26 — Piel de Gallina',
    eyebrow: 'NUEVA TEMPORADA 2025/26',
    title: 'Titular La Banda',
    ctaLabel: 'COMPRAR AHORA',
    targetCategory: 'titulares',
  },
  {
    id: 'retro',
    image: 'hero/slide-retro.jpg',
    alt: 'Archivo Retro 1986, 1996 y 2018 — Piel de Gallina',
    eyebrow: 'ARCHIVO HISTÓRICO • 1986 • 1996 • 2018',
    title: 'Ediciones Retro',
    ctaLabel: 'VER ARCHIVO RETRO',
    targetCategory: 'retro',
  },
  {
    id: 'nocturna',
    image: 'hero/slide-nocturna.jpg',
    alt: 'Camisetas Suplentes y Entrenamiento — Piel de Gallina',
    eyebrow: 'ALTERNATIVAS & TRAINING PRO',
    title: 'Noches Coperas',
    ctaLabel: 'VER SUPLENTES',
    targetCategory: 'suplentes',
  },
];

const QUICK_CATEGORIES: Array<{
  id: CategoryId;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'todas', label: 'Todo', icon: <LayoutGrid size={20} /> },
  { id: 'titulares', label: 'Titulares', icon: <Shirt size={20} /> },
  { id: 'suplentes', label: 'Suplentes', icon: <Flame size={20} /> },
  { id: 'retro', label: 'Retro', icon: <Trophy size={20} /> },
  { id: 'entrenamiento', label: 'Training', icon: <Dumbbell size={20} /> },
  { id: 'ninos', label: 'Niños', icon: <Sparkles size={20} /> },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  activeCategory,
  onSelectCategory,
  onScrollToCatalog,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const goPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  };

  const activeSlide = HERO_SLIDES[currentIndex];

  return (
    <section className="hero-carousel-section" aria-label="Destacados de Piel de Gallina">
      <div
        className="hero-carousel"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          className="hero-slides-track"
          style={{ transform: `translateX(-${currentIndex * 100}%)` }}
        >
          {HERO_SLIDES.map((slide) => (
            <div key={slide.id} className="hero-slide">
              <img
                src={`${import.meta.env.BASE_URL}${slide.image}`}
                alt={slide.alt}
                className="hero-slide-img"
              />
              <div className="hero-slide-scrim" />
              <div className="hero-slide-overlay container">
                <div className="hero-slide-caption">
                  <span className="hero-slide-eyebrow">{slide.eyebrow}</span>
                  <h1 className="hero-slide-title">{slide.title}</h1>
                </div>

                <button
                  type="button"
                  className="hero-slide-cta"
                  onClick={() => onSelectCategory(slide.targetCategory)}
                >
                  <span>{slide.ctaLabel}</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="hero-nav-btn prev"
          onClick={goPrev}
          aria-label="Banner anterior"
        >
          <ChevronLeft size={20} />
        </button>
        <button
          type="button"
          className="hero-nav-btn next"
          onClick={goNext}
          aria-label="Siguiente banner"
        >
          <ChevronRight size={20} />
        </button>

        <div className="hero-dots" role="tablist" aria-label="Seleccionar banner">
          {HERO_SLIDES.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={idx === currentIndex}
              aria-label={`Ver ${slide.title}`}
              className={`hero-dot ${idx === currentIndex ? 'active' : ''}`}
              onClick={() => setCurrentIndex(idx)}
            />
          ))}
        </div>
      </div>

      <div className="quick-categories-strip">
        <div className="container">
          <div className="quick-categories-inner" role="navigation" aria-label="Accesos rápidos">
            {QUICK_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`quick-cat-item ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onScrollToCatalog();
                  }}
                >
                  <span className="quick-cat-circle">{cat.icon}</span>
                  <span className="quick-cat-label">{cat.label}</span>
                </button>
              );
            })}
          </div>
          <span className="sr-only" aria-live="polite">
            Mostrando {activeSlide.title}
          </span>
        </div>
      </div>
    </section>
  );
};
