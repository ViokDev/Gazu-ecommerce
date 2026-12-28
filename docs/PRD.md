# Product Requirements Document

## 01 Product Overview
**Product Name:** GAZU
**Tagline:** Fashion That Moves With You.
**Description:** GAZU is a minimalist editorial fashion e-commerce platform offering elevated everyday essentials across Men, Women, Kids, and Beauty. Built with a sharp monochrome aesthetic and a frictionless 6-stage shopping journey, it bridges high-fashion editorial presentation with fast, conversion-focused online retail.

## 02 Problem
Modern fashion shoppers often face cluttered e-commerce interfaces, unclear sizing/fit details, forced account creation before checkout, and confusing post-purchase tracking or return processes. This creates friction and high cart abandonment.

## 03 Goal
Deliver a complete, production-ready editorial fashion e-commerce web application where users can discover products, verify sizing, check out (as a member or guest) in under 2 minutes, and seamlessly track or return orders within 15 days.

## 04 Target Users
- **Style-Conscious Young Adults (18–35):** Looking for minimalist, versatile monochrome wardrobe staples (Men & Women).
- **Modern Parents:** Shopping for comfortable, aesthetic everyday essentials for children (Kids).
- **Minimalist Beauty Enthusiasts:** Seeking clean, daily fragrance and skincare rituals (Beauty).

## 05 Core Features (Version 1)
- **Editorial Homepage:** Announcement bar (Free delivery above ₹999, Download App, Track Order, Help), sticky navbar, layered typography Hero section, black Category Strip (Men, Women, Kids), New Season / New Vibes campaign banner, Value Proposition bar, and Best of GAZU grid.
- **Live Search Overlay:** Instant search drawer with recent searches, trending keywords, live product previews, and empty-state recommendations.
- **Catalog / Product Listing Page (PLP):** Multi-criteria filtering (category, collection, size, max price), sorting (featured, newest, price low-to-high/high-to-low), and product cards with wishlist toggle & hover quick-add.
- **Product Detail Page (PDP):** Multi-angle gallery with zoom lightbox, model fit notes, color swatches, size selector with out-of-stock "Notify Me" flow, interactive Size Guide modal (CM/IN toggle), pincode delivery checker, fabric/shipping/returns accordions, and "Complete the Look" cross-sell.
- **Slide-out Cart & Wishlist Drawers:** Dynamic Free Delivery progress bar (₹999 threshold), quantity stepper, promo code validation (`GAZU10`, `WELCOME200`), and 1-click "Move to Cart" from Wishlist.
- **Authentication & Guest Checkout:** JWT-based Sign In / Register modal plus seamless Guest Checkout option.
- **Distraction-Free 3-Step Checkout:** Simplified header, sticky Order Summary, Step 1 (Contact & Shipping), Step 2 (Standard vs. Express Delivery), Step 3 (UPI, Card, Net Banking, COD), and Order Confirmation page.
- **Post-Purchase & Account Dashboard:** 5-stage live Track Order page (accessible without login via Order ID), Member Account Dashboard (My Orders, Profile, Saved Addresses, Wishlist), 15-Day Easy Return & Exchange request flow, and Help Center / FAQ modal.

## 06 Out of Scope (for now)
- Full Admin CMS Dashboard (product management is handled via PostgreSQL/DBeaver in v1).
- Live payment gateway webhooks (simulated payment confirmation flow in v1).
- Multi-currency switcher (strictly INR `₹` in v1).
- Real-time live chat support agent (contact form + searchable FAQ in v1).
- Native iOS/Android mobile apps (Download App modal with QR placeholder only).

## 07 Success Metrics
- End-to-end checkout flow completable in under 2 minutes without errors.
- 100% visual parity with the GAZU monochrome editorial design system across desktop and mobile.
- Zero broken states: every page handles loading skeletons, empty states, and form validation cleanly.