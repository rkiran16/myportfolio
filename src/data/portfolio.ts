import type { ImageMetadata } from 'astro';

import avatarImg from '../assets/avatar.jpg';
import agentLabImg from '../assets/work/agentlab.png';
import shopifyImg from '../assets/work/shopify-hydrogen.png';
import designSystemImg from '../assets/work/designsystem.png';
import exposureImg from '../assets/work/exposure.png';
import curryBowlImg from '../assets/work/currybowl.png';
import planetsImg from '../assets/work/planets.jpg';
import britannicaImg from '../assets/work/britannica.jpg';

import awsCloudImg from '../assets/certs/aws-cloud-certificate.png';
import awsDevImg from '../assets/certs/aws-developer-associate.png';
import awsAiImg from '../assets/certs/aws-certified-ai-practitioner-early-adopter.png';
import shopifyCertImg from '../assets/certs/headless-at-shopify-for-developers-verified-skill-b.png';

export interface ContactLink {
  readonly label: string;
  readonly href: string;
  readonly external?: boolean;
}

export interface WorkSample {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly stack: readonly string[];
  readonly image: ImageMetadata;
  readonly featured: boolean;
}

export interface ExperienceEntry {
  readonly title: string;
  readonly organization: string;
  readonly period: string;
  readonly paragraphs: readonly string[];
}

export interface Certification {
  readonly title: string;
  readonly url: string;
  readonly badge: ImageMetadata;
}

export interface EducationEntry {
  readonly degree: string;
  readonly school: string;
  readonly period: string;
}

export interface PortfolioRecord {
  readonly firstName: string;
  readonly lastName: string;
  readonly fullName: string;
  readonly role: string;
  readonly statement: string;
  readonly intro: string;
  readonly avatar: ImageMetadata;
  readonly resumePdfUrl: string;
  readonly skills: readonly string[];
  readonly contact: readonly ContactLink[];
  readonly workSamples: readonly WorkSample[];
  readonly careerProfile: string;
  readonly experience: readonly ExperienceEntry[];
  readonly certifications: readonly Certification[];
  readonly education: readonly EducationEntry[];
}

export const portfolio: PortfolioRecord = {
  firstName: 'Ravi',
  lastName: 'Kanculakunta',
  fullName: 'Ravi Kanculakunta',
  role: 'Senior Full Stack Engineer specializing in AI-augmented engineering, General Motors',
  statement: 'I like to build things that live on the internet.',
  intro:
    'I work as a Senior Full Stack Engineer at General Motors, specializing in AI-augmented engineering — using LLMs and modern AI tooling to design, build, and ship faster and better. I started my career as an Adobe Flex developer, then moved into web development with HTML, JS, and CSS.',
  avatar: avatarImg,
  resumePdfUrl:
    'https://raviresumebucket.s3.us-east-1.amazonaws.com/Ravi_kanculakunta_-Sr_Front_End_Developer.pdf',
  skills: [
    'React',
    'React Native',
    'JavaScript',
    'HTML',
    'CSS',
    'Sass',
    'Node.js',
    'Python',
    'AWS',
    'Bootstrap',
    'TypeScript',
    'Next.js',
    'AI Agents (LLMs)',
  ],
  contact: [
    { label: 'ravikancula@gmail.com', href: 'mailto:ravikancula@gmail.com' },
    { label: '425-614-9246', href: 'tel:+14256149246' },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/ravikanculakunta/',
      external: true,
    },
    {
      label: 'GitHub',
      href: 'https://github.com/rkiran16',
      external: true,
    },
  ],
  workSamples: [
    {
      id: 'agentlab-ai-pr-review',
      title: 'AgentLab — AI PR Review Agent',
      description:
        'Agentic AI code review: paste a GitHub PR to get severity-ranked findings with suggested fixes, streamed live with a full model trace — tokens, latency, and cost per step.',
      url: 'https://ai-agents-lab-jet.vercel.app/',
      stack: ['TypeScript', 'Next.js', 'Claude API', 'AI Agents'],
      image: agentLabImg,
      featured: true,
    },
    {
      id: 'hydrogen-ecommerce',
      title: 'Hydrogen e-Commerce',
      description: 'E-commerce platform built using Shopify and Hydrogen.',
      url: 'https://hydrogen-zeta-one.vercel.app/',
      stack: ['React', 'Shopify', 'Remix'],
      image: shopifyImg,
      featured: true,
    },
    {
      id: 'design-system-storybook',
      title: 'Design System with Storybook',
      description:
        'A reusable component library that helps contributors build UIs faster, built with Atomic Design Methodology on Bootstrap styles.',
      url: 'https://storybook-rcp9.vercel.app/?path=/story/introduction--page&globals=selectedStylesheetID:global',
      stack: ['JavaScript', 'Storybook'],
      image: designSystemImg,
      featured: true,
    },
    {
      id: 'exposure',
      title: 'Exposure',
      description:
        'A responsive store for buying photos online. Serverless, built with React, AWS Lambda, and a mock Stripe payment service.',
      url: 'https://exposure-eta.vercel.app',
      stack: ['React', 'Stripe', 'AWS', 'Sass'],
      image: exposureImg,
      featured: false,
    },
    {
      id: 'curry-bowl',
      title: 'Curry Bowl',
      description:
        'Online food ordering with digital menus, so restaurant customers can place and pay for orders. Built with React.',
      url: 'https://rkiran16.github.io/restaurant/',
      stack: ['React'],
      image: curryBowlImg,
      featured: false,
    },
    {
      id: '3d-planets',
      title: '3D Planets with React Three Fiber',
      description: '3D models of planets, built with React Three Fiber.',
      url: 'https://3d-two-ruddy.vercel.app/',
      stack: ['React', 'React Three Fiber'],
      image: planetsImg,
      featured: false,
    },
    {
      id: 'brittanica',
      title: 'Brittanica',
      description:
        'A responsive web application that displays information about countries. Built with JavaScript.',
      url: 'https://rkiran16.github.io/britannica-countries/',
      stack: ['JavaScript'],
      image: britannicaImg,
      featured: false,
    },
  ],
  careerProfile:
    'I am a Senior Full Stack Engineer at General Motors specializing in AI-augmented engineering, making meaningful contributions to teams of varying size and scope. I have proven experience at Cardinal Health and Sally Beauty in helping companies create and maintain a better code base for reusability. I drive projects forward as the development team leader, from concept to launch, while nurturing junior developers.',
  experience: [
    {
      title: 'Senior Full Stack Engineer',
      organization: 'General Motors',
      period: '2025 to present',
      paragraphs: [
        'Started at General Motors after my last day at IBM iX on September 30, 2025.',
      ],
    },
    {
      title: 'Sr. Front-End Developer',
      organization: 'IBM iX, San Francisco',
      period: '2017 to September 30, 2025',
      paragraphs: [
        'Built the React Native app for General Motors, which keeps users connected to and informed about their vehicle, from remote control to scheduling service.',
        'For Sally Beauty, built functional UI components for a React Native app, with logic kept in custom hooks.',
        'At Cardinal Health, worked as lead developer on a design system using Lit-Html, SCSS, and Storybook, and restructured applications into micro front-ends with Webpack Module Federation.',
      ],
    },
    {
      title: 'Front-End Developer',
      organization: 'Resource/Ammirati, Columbus',
      period: '2014 to 2017',
      paragraphs: [
        'Built responsive sites and microsites, and design systems based on Atomic Design, for clients such as Toys“R”Us, Barnes & Noble, and RCI.',
      ],
    },
    {
      title: 'UI Developer',
      organization: 'ICC, Columbus',
      period: '2010 to 2014',
      paragraphs: [
        'Started as an Adobe Flex developer on SRA Flex Literacy, working on both the UI and the service layer, then moved to HTML, CSS, and JS.',
      ],
    },
  ],
  certifications: [
    {
      title: 'AWS Cloud Practitioner',
      url: 'https://www.credly.com/badges/d50bf339-f6b1-412d-9390-a1cb2aa5dba2',
      badge: awsCloudImg,
    },
    {
      title: 'AWS Certified Developer – Associate',
      url: 'https://www.credly.com/badges/939b7106-5cf8-46db-9c57-d968489c2aa8',
      badge: awsDevImg,
    },
    {
      title: 'AWS Certified AI Practitioner Early Adopter',
      url: 'https://www.credly.com/badges/9ff09a36-d459-4d4a-a64a-cf0fe0e8fd9b/public_url',
      badge: awsAiImg,
    },
    {
      title: 'Headless at Shopify for Developers',
      url: 'https://www.credly.com/badges/1b3cfd54-e0ce-4636-85d3-4fc5a35023b6',
      badge: shopifyCertImg,
    },
  ],
  education: [
    {
      degree: 'MS in Computer Science',
      school: 'Stratford University',
      period: '2008 to 2010',
    },
    {
      degree: 'BS in Computer Science',
      school: 'Jawaharlal Nehru Technological University',
      period: '2004 to 2007',
    },
  ],
};
