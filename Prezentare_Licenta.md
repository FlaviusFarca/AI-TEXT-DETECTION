# Structură Prezentare PowerPoint - Proiect de Licență
*Te rugăm să copiezi aceste texte în template-ul tău de PowerPoint. Am respectat cu strictețe regula de maximum 10 linii scurte pe diapozitiv.*

---

## Slide 1: Titlul Lucrării
**Titlu:** Detecția textului generat de AI prin fine-tuning RoBERTa
**Candidat:** Flavius-Alin FARCA
**Coordonator științific:** ș.l.dr.ing. Norbert GAL-NĂDĂȘAN
**Sesiunea:** Iunie 2026

---

## Slide 2: Scopul și Motivarea Lucrării
*(Mențiune verbală: Am ales această lucrare datorită expansiunii majore a modelelor lingvistice în educație și a nevoii de instrumente anti-plagiat.)*
- Proliferarea rapidă a modelelor LLM pe scară largă.
- Creșterea riscului de plagiat și dezinformare online.
- Nevoia unui detector robust, transparent și de încredere.
- Scopul principal: Evaluarea și îmbunătățirea detecției "cross-model".

---

## Slide 3: Ipotezele Lucrării
- Detecția automată necesită un sistem avansat de fragmentare (chunking).
- Modelele antrenate pe un singur AI suferă de supraclasificare.
- Arhitecturile Transformer depășesc clar metodele statistice clasice (TF-IDF).
- Diversificarea masivă a datelor îmbunătățește considerabil generalizarea modelului.

---

## Slide 4: Structura Lucrării
- Analiza stadiului actual și a metodelor existente.
- Fundamentarea teoretică (Arhitecturile Transformer, BERT, RoBERTa).
- Metodologia de preprocesare și extindere a dataset-ului.
- Implementarea practică a modelelor de detecție.
- Evaluarea riguroasă a rezultatelor obținute și validarea externă.

---

## Slide 5: Elementele Specifice și Contribuții
- Generarea unui dataset original (4.932 texte) folosind API-ul Groq.
- Date provenite din 5 modele diferite (Llama, Claude, Gemini, etc.).
- Construirea unui sistem funcțional cu interfață grafică interactivă.
- Validare externă realizată pe setul de date independent RAID.

---

## Slide 6: Partea Aplicativă (Aplicația Web)
- Dezvoltată integral în Python folosind framework-ul Streamlit.
- Analiză unică de text și analiză în serie (batch processing).
- Export automat de rapoarte PDF detaliate (Forensic Audit).
- Evidențierea vizuală a fragmentelor de text generate artificial.

---

## Slide 7: Metode Utilizate (Machine Learning)
- **Modelul Baseline:** TF-IDF combinat cu Logistic Regression.
- **Modelul Avansat:** Fine-tuning pe arhitectura Transformer RoBERTa.
- **RoBERTa v1:** Antrenat exclusiv pe texte din ChatGPT.
- **RoBERTa v2:** Antrenat pe dataset-ul extins (Multi-model).

---

## Slide 8: Rezultate: In-Domain (Pe date cunoscute)
*(Aici adaugi un grafic din lucrare cu acuratețea In-Domain)*
- Modelul statistic Baseline a obținut o acuratețe de 97,32%.
- RoBERTa v1 a atins o precizie remarcabilă de 99,91%.
- RoBERTa v2 a menținut performanța excelentă (99,62%).
- Concluzie: Detecția pe modele deja învățate este rezolvată.

---

## Slide 9: Rezultate: Cross-Model (Provocarea majoră)
*(Aici adaugi graficul care arată scăderea drastică a lui V1)*
- RoBERTa v1 a suferit o degradare severă (25,96%).
- Modelul antrenat pe o singură sursă nu poate generaliza.
- RoBERTa v2 a crescut acuratețea la 88,49% (pe NVIDIA Nemotron).
- O îmbunătățire extraordinară de +62,53 puncte procentuale.

---

## Slide 10: Validare Externă (RAID Benchmark)
*(Aici poți adăuga un tabel cu cele 10 modele din RAID)*
- Evaluarea finală realizată pe 10 modele externe nevăzute.
- RoBERTa v2 a obținut o medie generală solidă de 88,09%.
- Rezultat excepțional pe modele complexe precum Llama-chat (99,00%).
- Validarea dovedește utilitatea practică a detectorului propus.

---

## Slide 11: Concluziile Lucrării
- Detecția robustă cross-model este o sarcină fezabilă.
- Diversitatea surselor de antrenare este factorul absolut determinant.
- Detecția bazată pe Transformer surclasează sistemele statistice clasice.
- Aplicația practică poate fi integrată direct în mediul academic.

---

## Slide 12: Direcții Viitoare
- Reducerea bias-ului de analiză față de vorbitorii non-nativi.
- Creșterea rezistenței la atacuri adversariale (texte parafrazate intenționat).
- Extinderea sistemului de detecție la un nivel mult mai granular.
- Diversificarea setului de antrenare cu texte de specialitate.

---

## Slide 13: Întrebări și Răspunsuri
- Vă mulțumesc pentru atenția acordată!
- [Timp rezervat întrebărilor din partea comisiei]
