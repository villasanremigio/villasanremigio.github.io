# Matrice di controlli e rapporto delle prove

Gli esiti di seguito marcati **Da eseguire** non sono stati verificati con un account/browser nel corso di questa modifica. Compilare la data e l'esito reale; allegare evidenze senza password, token o link di recupero.

| ID | Ruolo | Controllo | Esito atteso | Stato |
| --- | --- | --- | --- | --- |
| PUB-01 | Pubblico | Aprire la home e selezionare Consulta catalogo | Si apre il catalogo pubblico senza richiesta di accesso | Da eseguire |
| PUB-02 | Pubblico | Cercare e filtrare piante | Elenco coerente; solo piante pubblicate e visibili | Da eseguire |
| PUB-03 | Pubblico | Aprire un QR pubblico e tornare alla lista | La scheda è corretta e il ritorno alla lista funziona | Da eseguire |
| AUTH-01 | Ospite | Inviare una richiesta di accesso | Gmail apre un messaggio indirizzato agli Admin, pronto per revisione e invio | Da eseguire |
| AUTH-02 | Ospite | Avviare recupero password | Gmail apre il messaggio; l'Admin può generare il link recovery separato | Da eseguire |
| AUTH-03 | Utente | Completare un link di recupero valido e uno scaduto | Il valido consente di impostare la password; lo scaduto mostra istruzioni e non modifica l'account | Da eseguire |
| ED-01 | Editor | Combinare specie, condizione e stato in Piante | Le righe corrispondono all'intersezione dei filtri | Da eseguire |
| ED-02 | Editor | Cambiare visibilità di una pianta autorizzata | Icona e visibilità cambiano senza perdere filtri | Da eseguire |
| ED-03 | Editor | Creare una specie e provare ad attivarla/modificarne una esistente | La bozza è consentita; attivazione/modifica protetta da policy | Da eseguire |
| ED-04 | Editor | Aprire panoramica e osservare attività | Sono mostrate solo le proprie attività | Da eseguire |
| ADM-01 | Admin | Combinare filtri in Piante | Tutti i filtri funzionano congiuntamente | Da eseguire |
| ADM-02 | Admin | Filtrare specie, cambiare lucchetto | Lo stato cambia e famiglia/ricerca/stato restano impostati | Da eseguire |
| ADM-03 | Admin | Inserire altezze tipiche negative | Il form blocca il valore e mostra errore leggibile | Da eseguire |
| ADM-04 | Admin | Invitare una nuova email e ripetere con la stessa email | Primo invito crea account; duplicato è rifiutato con messaggio utile | Da eseguire |
| ADM-05 | Admin | Aprire dettagli attività CREATE | Il nuovo valore mostra il codice P#### o S#### | Da eseguire |
| SEC-01 | Admin/Editor | Provare accesso a profili, log completi e azioni non autorizzate | RLS e UI negano operazioni non appartenenti al ruolo | Da eseguire |
| REL-01 | Tecnico | Verificare workflow Pages e URLs dopo deploy | Build completata e home, admin, catalogo e QR rispondono | Da eseguire |

## Campi per ogni esecuzione

Data/ora: ____________  Versione/commit: ____________  Ambiente: ____________

Browser/dispositivo: ____________________  Ruolo account di prova: ____________________

Esito/issue: ______________________________________________________________

## Evidenze storiche

I file `test_evidence_*.txt` raccolgono verifiche precedenti su RLS, permessi, piante e specie. Sono evidenze storiche e non dimostrano l'esito dei controlli sopra sulla versione corrente.
