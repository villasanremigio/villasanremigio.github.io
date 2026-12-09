# Manuale Admin

## Accesso

Aprire la home e scegliere **Area riservata**. Dopo l'accesso, il sistema applica il ruolo associato al profilo Supabase. Non condividere la password; uscire dal menu laterale al termine della sessione.

## Piante e specie

- In **Piante**, cercare per codice o specie e combinare filtri di specie, condizione e stato.
- Usare l'icona dell'occhio per cambiare la visibilità pubblica. La pubblicazione richiede una specie attiva.
- Aprire **Modifica** per aggiornare i dati della scheda e salvare.
- In **Specie**, usare i filtri di ricerca, famiglia e stato. Il lucchetto commuta il permesso di utilizzo; il filtro resta applicato dopo la modifica.
- Le altezze tipiche accettano solo valori pari o superiori a zero.

## Utenti

In **Utenti**, aprire **Invita utente**, compilare nome, cognome, email unica e ruolo, poi creare. L'interfaccia chiama `admin-workflow`, che crea o individua l'identità Supabase e prepara il link adatto. Copiare il link e consegnarlo al destinatario in modo riservato. Per un utente già registrato, aprire il profilo e selezionare **Copia link di recupero**.

Un Editor può creare bozze di specie e gestire le piante, ma non può amministrare profili né attivare specie. Verificare attentamente il ruolo prima di salvare.

## Registro attività

Il riepilogo mostra le attività del proprio account. Il registro completo è disponibile solo agli Admin; ogni riga apre i dettagli in sola lettura. Per un evento di creazione, il valore nuovo riporta il codice del record, quando presente.

## Richieste email

Le richieste di accesso e recupero vengono inviate dall'utente via Gmail agli Admin. Non sono una coda nella console. Dopo aver ricevuto la richiesta, verificare l'identità e creare o riattivare l'utenza manualmente attraverso **Utenti**.
