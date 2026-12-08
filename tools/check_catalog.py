#!/usr/bin/env python3
"""Validate the ingredient catalog, substitution map and TheMealDB ingredient map.

Usage: python tools/check_catalog.py   (stdlib only; exits 1 on any error)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INGREDIENTS = ROOT / 'assets' / 'seed' / 'ingredients.json'
SUBSTITUTIONS = ROOT / 'assets' / 'seed' / 'substitutions.json'
MEALDB_MAP = ROOT / 'tools' / 'mealdb_ingredient_map.json'

CATEGORIES = {'vegetables', 'fruit', 'meat', 'fish', 'dairy', 'grains',
              'legumes', 'nuts', 'spices', 'condiments', 'other'}
# Pantry basics assumed to be in every kitchen (app setting "assumeStaples").
STAPLES = {'salt', 'black-pepper', 'water', 'vegetable-oil', 'sugar', 'flour', 'vinegar', 'paprika-powder',
           'bay-leaf', 'baking-powder', 'baking-soda', 'vanilla-sugar', 'stock', 'vegeta', 'oregano', 'cinnamon'}
KEBAB = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def nonempty(s):
    return isinstance(s, str) and s.strip() != ''


def main():
    errors = []
    err = errors.append

    ingredients = load(INGREDIENTS)
    subs = load(SUBSTITUTIONS)
    mealdb = load(MEALDB_MAP)

    if not isinstance(ingredients, list):
        err('ingredients.json must be an array')
        ingredients = []
    ids = set()
    for i, ing in enumerate(ingredients):
        iid = ing.get('id')
        where = f'ingredient[{i}] {iid!r}'
        if not isinstance(iid, str) or not KEBAB.match(iid):
            err(f'{where}: id is not kebab-case')
        if iid in ids:
            err(f'{where}: duplicate id')
        ids.add(iid)
        name = ing.get('name') or {}
        for lang in ('sr', 'en'):
            if not nonempty(name.get(lang)):
                err(f'{where}: empty name.{lang}')
        syn = ing.get('synonyms')
        if not isinstance(syn, dict):
            err(f'{where}: synonyms must be an object')
        else:
            for lang in ('sr', 'en'):
                lst = syn.get(lang)
                if not isinstance(lst, list) or not all(nonempty(s) for s in lst):
                    err(f'{where}: synonyms.{lang} must be a list of non-empty strings')
        if ing.get('category') not in CATEGORIES:
            err(f'{where}: invalid category {ing.get("category")!r}')
        if not isinstance(ing.get('isStaple'), bool):
            err(f'{where}: isStaple must be boolean')
        elif ing['isStaple'] != (iid in STAPLES):
            err(f'{where}: isStaple must be true only for {sorted(STAPLES)}')

    n_subs = 0
    if not isinstance(subs, dict):
        err('substitutions.json must be an object')
        subs = {}
    for key, lst in subs.items():
        if key not in ids:
            err(f'substitutions: unknown key {key!r}')
        if not isinstance(lst, list) or not lst:
            err(f'substitutions[{key!r}]: must be a non-empty list')
            continue
        seen = set()
        for s in lst:
            n_subs += 1
            sid = s.get('substituteId')
            if sid not in ids:
                err(f'substitutions[{key!r}]: unknown substituteId {sid!r}')
            if sid == key:
                err(f'substitutions[{key!r}]: substitute equals key')
            if sid in seen:
                err(f'substitutions[{key!r}]: duplicate substitute {sid!r}')
            seen.add(sid)
            note = s.get('note') or {}
            for lang in ('sr', 'en'):
                if not nonempty(note.get(lang)):
                    err(f'substitutions[{key!r}] -> {sid!r}: empty note.{lang}')

    if not isinstance(mealdb, dict):
        err('mealdb_ingredient_map.json must be an object')
        mealdb = {}
    for name, target in mealdb.items():
        if name != name.strip().lower():
            err(f'mealdb map: key {name!r} is not lowercased/trimmed')
        if target not in ids:
            err(f'mealdb map: {name!r} -> unknown id {target!r}')

    print(f'ingredients: {len(ingredients)} | substitution keys: {len(subs)} '
          f'({n_subs} substitutes) | mealdb map entries: {len(mealdb)}')
    if errors:
        for e in errors:
            print('ERROR:', e)
        print(f'FAILED with {len(errors)} error(s)')
        return 1
    print('OK')
    return 0


if __name__ == '__main__':
    sys.exit(main())
