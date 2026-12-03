"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import styles from "./TopContributors.module.css";
import { resourceAPI } from "@/app/lib/api/resource";
import Avatar from '@/public/assets/adaeze.png';

interface Contributor {
  id: string;
  avatar: string | typeof Avatar;
  name: string;
  role: string;
  stats: { value: string; label: string }[];
}

export default function TopContributors() {
  const [contributors, setContributors] = useState<Contributor[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await resourceAPI.getAllResources({ limit: 100 });
        if (!res.success || !res.data?.resources) return;

        const byOwner = new Map<string, { name: string; avatar: string; count: number; confidenceSum: number }>();
        for (const resource of res.data.resources) {
          const ownerId = resource.owner?._id || "";
          if (!ownerId || !resource.owner?.name) continue;
          const entry = byOwner.get(ownerId) || {
            name: resource.owner.name,
            avatar: resource.owner.avatar || "",
            count: 0,
            confidenceSum: 0,
          };
          entry.count += 1;
          entry.confidenceSum += resource.confidenceScore || 0;
          byOwner.set(ownerId, entry);
        }

        const ranked = Array.from(byOwner.entries())
          .map(([id, entry]) => ({
            id,
            avatar: entry.avatar || Avatar,
            name: entry.name,
            role: "Contributor",
            stats: [
              { value: String(entry.count), label: "Resources Uploaded" },
              { value: `${Math.round((entry.confidenceSum / entry.count) * 100)}%`, label: "Confidence Score" },
            ],
          }))
          .sort((a, b) => Number(b.stats[0].value) - Number(a.stats[0].value))
          .slice(0, 4);

        if (!cancelled) setContributors(ranked);
      } catch (err) {
        console.error("Failed to load top contributors:", err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!contributors || contributors.length === 0) return null;

  return (
    <section className={styles.section}>
      <div className={styles.container}>
        <div className={styles.header}>
          <span className={styles.badge}>TOP CONTRIBUTORS</span>
          <h2 className={styles.title}>Learn from people who&apos;ve done it</h2>
          <p className={styles.subtitle}>
            Every contributor has a verified career story behind their uploads. No bots, no recycled advice.
          </p>
        </div>

        <div className={styles.grid}>
          {contributors.map((contributor) => (
            <div key={contributor.id} className={styles.card}>
              <div className={styles.cardGradient}></div>

              <div className={styles.avatarContainer}>
                <Image src={contributor.avatar} alt={contributor.name} width={64} height={64} className={styles.avatar} unoptimized={typeof contributor.avatar === "string"} />
              </div>

              <h3 className={styles.name}>{contributor.name}</h3>
              <p className={styles.role}>{contributor.role}</p>

              <div className={styles.divider}></div>

              <div className={styles.statsContainer}>
                {contributor.stats.map((stat, idx) => (
                  <div key={idx} className={styles.statBox}>
                    <span className={styles.statValue}>{stat.value}</span>
                    <span className={styles.statLabel}>{stat.label}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
