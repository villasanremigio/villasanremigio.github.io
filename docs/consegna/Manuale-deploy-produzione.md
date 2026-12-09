# Manuale di deploy in produzione

## Componenti

- Sito statico su GitHub Pages dal ramo configurato nel repository.
- Database, autenticazione, policy RLS e viste pubbliche su Supabase.
- Funzione Edge `admin-workflow` per creazione account e generazione di link con credenziali server-side.

## Procedura

1. Rivedere le modifiche e verificare che `admin/config.js` contenga solo URL e chiave publishable. Non committare chiavi segrete o dati personali di test.
2. Nel repository locale, aggiornare il ramo di lavoro e creare una modifica isolata; verificare il riepilogo delle differenze prima del commit.
3. Per nuove migrazioni, confrontare `supabase/migrations/` con la cronologia del progetto Supabase. Applicare solo le migrazioni attese, nell'ordine corretto, al progetto di produzione `zxhrtrzcilyhpdwurkzy`.
4. Se è cambiata `admin-workflow`, distribuire la funzione al progetto corretto. Verificare che i segreti richiesti siano impostati nell'ambiente Supabase; non inserirli in file del sito né passarli come output di terminale.
5. Pubblicare le modifiche del sito integrando il ramo approvato nel ramo GitHub Pages. Attendere il workflow `pages build and deployment` completato con esito positivo.
6. Aprire la home pubblica, il catalogo, un URL QR e `/admin/`. Controllare accesso Admin/Editor, filtri, modifica di una scheda e visibilità pubblica.
7. Eseguire i controlli post-rilascio registrati in `../../informe-pruebas/Matrice-controlli.md`. Registrare data, ruolo di prova, esito ed eventuale issue.

## Ripristino

Per un difetto del sito, ripubblicare l'ultimo commit stabile su GitHub Pages. Le migrazioni del database vanno ripristinate solo con una migrazione correttiva compatibile con i dati già presenti; non cancellare o ricreare tabelle per ripristinare il sito. Se la funzione non funziona, correggere e ridistribuire la Edge Function senza esporre la service-role key.

## Segreti e dati

La chiave publishable è pubblica per progetto. La service-role key e ogni segreto della funzione restano solo nei secret Supabase. Non registrare link di invito/recupero o password nei log e non allegare dati personali reali alle evidenze di test.

## Nota sul registro Supabase verificato il 9 dicembre 2026

La cronologia remota riporta ancora senza stato applicato le migrazioni `20261202090000` e `20261202110000`, mentre la migrazione della policy personale `20261209100000` risulta applicata. Prima di un futuro `db push`, confrontare il contenuto delle due migrazioni non registrate con lo schema effettivo: potrebbero essere state eseguite manualmente. Non applicarle in blocco né riparare lo storico senza aver verificato le tabelle e policy sul progetto.
