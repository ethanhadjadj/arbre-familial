# Arbre familial

App web privée de généalogie. Ce dépôt contient seulement l'app compilée et le schéma de la base (`schema.sql`).

Aucune donnée familiale ici : les fiches et les images sont dans une base Supabase, lisibles seulement par les adresses invitées. La clé visible dans le code est publique par nature et ne donne accès à rien sans connexion.

## Fonds de carte historiques

Les frontières d'époque (dossier `fonds/`) sont dérivées de [historical-basemaps](https://github.com/aourednik/historical-basemaps) d'André Ourednik, sous licence GPL-3.0. `fonds/fonds.py` contient toutes les modifications : découpe, simplification, noms en français, statut de l'Algérie, de la Tunisie et de l'Alsace-Moselle. Ces données restent sous GPL-3.0 (`fonds/LICENSE`).
