import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Clock3, Newspaper, Search, Send, Sparkles, Pause, Play, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Logo } from "@/components/site/Logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { neon } from "@/integrations/neon/client";

type Bloc = { type: "paragraph" | "heading" | "quote" | "list" | "image" | "video"; text?: string; items?: string[]; src?: string; alt?: string };
type Article = { id: string; titre: string; slug: string; chapeau: string; categorie: string; contenu: Bloc[]; image_couverture: string | null; image_alt: string; auteur: string; publie_le: string; temps_lecture: number; a_la_une: boolean };
const table = () => neon.from("actualites");
const familles = ["Toutes", "Vie de la mutuelle", "Communiqu√©s", "Actions et √©v√©nements", "Solidarit√© et assistance", "Conseils pratiques", "Partenariats", "√âducation et pr√©vention"];
function dateFr(value: string) { return new Date(value).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); }

function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null∂ªßq´^