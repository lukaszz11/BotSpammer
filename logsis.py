# language: Python, file: log_analyzer.py
# *analiza boty.log — statystyki, top powody kickow, aktywnosc*
# *uruchomienie: python tools/log_analyzer.py*
# *wymaga: bot5-3.js z wlaczonym logiem do pliku*

import os
import re
import sys
from collections import Counter
from datetime import datetime

SCIEZKA_LOG = os.path.join(os.path.dirname(__file__), '..', 'boty.log')

def analizuj():
    if not os.path.exists(SCIEZKA_LOG):
        print(f'[!] Brak pliku {SCIEZKA_LOG}')
        print('[i] Wlacz "Log do pliku" w bocie (menu 13 -> 2)')
        return

    with open(SCIEZKA_LOG, 'r', encoding='utf-8', errors='ignore') as f:
        linie = f.readlines()

    if not linie:
        print('[!] Log jest pusty')
        return

    weszli = 0
    wyszli = 0
    kicki = Counter()
    bledy = Counter()
    rejestracje = 0
    ruchy = Counter()
    pierwsza_linia = linie[0][:23]
    ostatnia_linia = linie[-1][:23]

    for linia in linie:
        if '[+]' in linia and 'wszedł' in linia:
            weszli += 1
        if '[-]' in linia and 'wyszedł' in linia:
            wyszli += 1
        if '[✓]' in linia and 'zarejestrowany' in linia:
            rejestracje += 1

        # kicki
        m = re.search(r'kicked:\s*(.+)', linia)
        if m:
            powod = m.group(1).strip()
            # skroc powod
            powod = re.sub(r'\{.*\}', '', powod)[:60]
            kicki[powod] += 1

        # bledy
        m = re.search(r'error:\s*(.+)', linia)
        if m:
            blad = m.group(1).strip()[:60]
            bledy[blad] += 1

        # ruchy
        m = re.search(r'\[🚶\]\s+\S+\s+(\w+)', linia)
        if m:
            ruchy[m.group(1)] += 1

    print(f'--- ANALIZA LOGU ---')
    print(f'  Plik:           {SCIEZKA_LOG}')
    print(f'  Linii:          {len(linie)}')
    print(f'  Od:             {pierwsza_linia}')
    print(f'  Do:             {ostatnia_linia}')
    print()

    print(f'--- BOTY ---')
    print(f'  Weszli:         {weszli}')
    print(f'  Wyszli:         {wyszli}')
    print(f'  Rejestracje:    {rejestracje}')
    print(f'  Roznica:        {weszli - wyszli}')
    if weszli > 0:
        print(f'  Przezywalnosc:  {(weszli - wyszli) / weszli * 100:.1f}%')
    print()

    if kicki:
        print(f'--- TOP KICKI ({len(kicki)}) ---')
        for powod, ile in kicki.most_common(10):
            print(f'  [{ile:5d}x] {powod}')
        print()

    if bledy:
        print(f'--- TOP BLEDY ({len(bledy)}) ---')
        for blad, ile in bledy.most_common(10):
            print(f'  [{ile:5d}x] {blad}')
        print()

    if ruchy:
        print(f'--- AKTYWNOSC (ruchy) ---')
        for ruch, ile in ruchy.most_common():
            print(f'  {ruch:12s}: {ile}')
        print()

if __name__ == '__main__':
    analizuj()