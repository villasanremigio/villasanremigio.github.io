# Villa San Remigio

Catalogo botanico statico del parco di Villa San Remigio, pubblicato con GitHub Pages e collegato a Supabase.

## Struttura del repository

| Cartella/file | Contenuto |
| --- | --- |
| `admin/` | Accesso privato, pannello Admin/Editor, schede di piante e specie, gestione account e flusso di recupero password. |
| `catalogo/` | Catalogo botanico pubblico e relative funzioni di ricerca e filtro. |
| `p/` | Pagine statiche raggiungibili tramite QR; ogni pagina carica il record pubblico della pianta corrispondente. |
| `supabase/migrations/` | Modifiche versionate allo schema, alle viste e alle policy RLS del database. |
| `supabase/functions/` | Funzioni server-side Supabase. `admin-workflow` gestisce inviti e link di recupero con chiavi privilegiate solo lato server. |
| `supabase/snippets/` | Query SQL di supporto, da esaminare prima dell'uso. |
| `docs/` | Documentazione tecnica e materiali per la consegna. |
| `informe-pruebas/` | Evidenze storiche e matrice dei controlli funzionali e di sicurezza. |
| `index.html`, `public.css` | Home pubblica con accesso al catalogo e all'area riservata, e stili pubblici condivisi. |
| `package.json` | Dipendenze di sviluppo e script disponibili. |

Le cartelle `p/P####/` sono generate per mantenere URL QR permanenti. Non inserire immagini botaniche nel database: le schede pubbliche usano i campi autorizzati dalle viste Supabase.

## Ruoli e accesso

- **Pubblico:** consulta solo le piante pubblicate e visibili, tramite le viste `public_plants` e `public_species` e le policy RLS.
- **Editor:** aggiorna le piante e prepara bozze di specie; non amministra gli utenti e non abilita le specie.
- **Admin:** gestisce gli utenti, abilita o disabilita specie e consulta il registro completo.
- Le richieste di accesso e recupero aprono Gmail con un messaggio preparato verso `vsanremigio@gmail.com`; il mittente deve premere Invia. Un Admin crea l'utenza o copia un link Supabase di recupero e lo consegna manualmente.

## Configurazione e sicurezza

L'URL Supabase e la chiave publishable sono configurati in `admin/config.js`. La chiave publishable è destinata al browser; le autorizzazioni sono applicate da RLS. Non inserire mai una chiave `service_role` nel sito. I segreti della funzione `admin-workflow` vanno configurati nel progetto Supabase e usati esclusivamente dalla funzione.

Applicare le migrazioni in ordine sul progetto corretto, distribuire la funzione Edge quando cambia e verificare accesso, invito e recupero con account di prova separati per ruolo. La pagina è statica: il rilascio del sito avviene tramite GitHub Pages dopo l'integrazione dei cambiamenti nel ramo di pubblicazione.

## Documentazione di consegna

I manuali, l'architettura, la guida di stile e il verbale sono in `docs/consegna/`. Le prove storiche e i controlli ancora da eseguire sono raccolti in `informe-pruebas/`. Gli stati riportati nelle matrici devono essere aggiornati con l'esito reale e la data di ciascuna prova.
