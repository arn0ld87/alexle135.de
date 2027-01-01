-- Bestehende Einträge in rate_limit_hits enthalten Klartext-IPs (<ip>|<bucket>).
-- Ab #133 speichert src/lib/rateLimit.ts nur noch gesalzene IP-Hashes
-- (<sha256(salt|ip)[0..32]>|<bucket>); alte Klartext-Zeilen werden einmalig entfernt.
delete from rate_limit_hits;
