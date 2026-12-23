#!/usr/bin/env python3
"""Validate all 6 ЕГЭ Russian language trainer JSON databases."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

# Ensure UTF-8 stdout/stderr on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"

VOWELS = "аеиоуыэюя"
CYRILLIC_WORD_RE = re.compile(r"^[а-я-]+$")

FILES_SPEC = [
    ("task4.json", 4, "stress", 250, 310),
    ("task7.json", 7, "choice", 200, None),
    ("task9.json", 9, "gap", 250, None),
    ("task10.json", 10, "gap", 250, None),
    ("task11.json", 11, "gap", 250, None),
    ("task12.json", 12, "gap", 250, None),
]

MIN_GRAND_TOTAL = 1200

# Obsolete / excluded FIPI words for Task 4
EXCLUDED_TASK4_WORDS = {
    "нарост",
    "поручни",
    "жилось",
    "наврала",
    "соврала",
    "сорит",
    "кормящий",
    "подняв",
    "донельзя",
    "затемно",
    "досыта",
    "обеспечение",
}

# Golden stress dictionary: uppercase vowel marks the stressed syllable.
# 'Ё' implies revealWord must contain 'ё' at that position (and word uses 'е').
GOLDEN_STRESSES_RAW = [
    "нАчатый", "зАнятый", "прИнятый", "сОгнутый", "зАгнутый",
    "начАть", "нАчал", "началА", "нАчали",
    "принЯть", "прИнял", "принялА", "прИняли",
    "занЯть", "зАнял", "занялА", "зАняли",
    "понЯть", "пОнял", "понялА", "пОняли",
    "чЕрпать", "исчЕрпать", "опОшлить", "освЕдомиться", "освЕдомишься",
    "балОванный", "избалОванный", "баловАть", "балУясь",
    "пломбировАть", "опломбировАть", "принУдить", "откУпорить", "закУпорить",
    "оклЕить", "озлОбить", "облегчИть", "ободрИть", "углубИть",
    "кровоточИть", "включИть", "включИт", "вручИт",
    "звонИт", "позвонИт", "перезвонИт", "дозвонИтся", "сверлИт", "укрепИт",
    "клАла", "крАлась", "послАла", "отослАла",
    "убралА", "добралА", "обогналА", "прибылА", "снялА", "сорвалА",
    "вралА", "гналА", "ждалА", "звалА", "лилА", "бралА", "взялА",
    "красИвее", "красИвейший", "кУхонный", "слИвовый", "оптОвый",
    "мозаИчный", "прозорлИва", "знАчимый", "вернА", "ловкА", "украИнский",
    "свЁкла", "шофЁр", "тОрты", "бАнты", "шАрфы", "срЕдства",
    "квартАл", "каталОг", "договОр", "жалюзИ", "диспансЕр",
    "добелА", "докраснА", "дОверху", "дОнизу", "дОсуха",
    "зАсветло", "зАгодя", "вОвремя", "нАвзничь", "наверхУ",
    "Издавна", "ненадОлго",
]

def _parse_golden_stresses(items: list[str]) -> dict[str, tuple[int, bool]]:
    result: dict[str, tuple[int, bool]] = {}
    for marked in items:
        idx = -1
        uses_yo = False
        chars: list[str] = []
        for i, ch in enumerate(marked):
            if ch.isupper():
                if idx != -1:
                    raise ValueError(f"Multiple stressed vowels in golden word: {marked}")
                idx = i
                if ch == "Ё":
                    uses_yo = True
                    chars.append("е")
                else:
                    chars.append(ch.lower())
            else:
                chars.append(ch.lower())
        if idx == -1:
            raise ValueError(f"No stressed vowel in golden word: {marked}")
        word = "".join(chars)
        result[word] = (idx, uses_yo)
    return result

GOLDEN_STRESSES = _parse_golden_stresses(GOLDEN_STRESSES_RAW)

# Golden norms for Task 7: (normative_substring_or_phrase, forbidden_wrong_option_patterns)
# Checked against the card's options: if the pair contains both a normative form and a
# corresponding common error, the normative form MUST be at correctIndex.
GOLDEN_TASK7_PAIRS: list[tuple[str, str]] = [
    ("носков", "носок"),
    ("чулок", "чулков"),
    ("помидоров", "помидор"),
    ("грузин", "грузинов"),
    ("сапог", "сапогов"),
    ("туфель", "туфлей"),
    ("полотенец", "полотенцев"),
    ("пятисот", "пятьсот"),
    ("шестьюстами", "шестьсот"),
    ("обеими", "обоими"),
    ("поезжай", "езжай"),
    ("поезжай", "ехай"),
    ("ляг", "ляжь"),
    ("клади", "ложи"),
    ("по приезде", "по приезду"),
]

# Mandatory homophone stems/templates for Tasks 9–12
MANDATORY_HOMOPHONE_PATTERNS: list[str] = [
    "пос..деть",
    "прим..рять",
    "разв..ваться",
    "ув..дать",
    "об..жать",
    "отв..рить",
    "пол..скать",
    "сп..шите",
    "разр..дить",
    "ум..лять",
    "посв..тить",
    "ст..рожил",
    "ч..стота",
    "скр..п",
    "укр..тить",
    "пр..бывать",
    "пр..дать",
    "пр..емник",
    "пр..зирать",
    "пр..клонить",
    "пр..творить",
    "пр..ступить",
    "пр..ходящ",
    "пр..терпе",
    "пр..врат",
    "пр..дел",
    "обессил..",
    "обезлюд..",
    "обескров..",
    "обезлес..",
    "замеш..нн",
    "выкач..нн",
    "развеш..нн",
    "обвеш..нн",
    "пристрел..нн",
    "вывал..нн",
    "выбер..те",
    "выпиш..те",
    "крикн..те",
    "вытр..те",
    "стукн..те",
]


def _norm_ctx(ctx: Any) -> str:
    if not isinstance(ctx, str):
        return ""
    return " ".join(ctx.strip().lower().split())


def _norm_opt(opt: str) -> str:
    return " ".join(opt.strip().lower().split())


def validate_all() -> int:
    errors: list[str] = []
    warnings: list[str] = []
    seen_ids: dict[str, str] = {}
    counts: dict[str, int] = {}
    grand_total = 0

    for filename, expected_task, expected_kind, min_count, max_count in FILES_SPEC:
        path = DATA_DIR / filename
        if not path.exists():
            errors.append(f"[{filename}] Missing file: {path}")
            continue

        try:
            with path.open("r", encoding="utf-8") as f:
                data = json.load(f)
        except Exception as exc:
            errors.append(f"[{filename}] Invalid JSON: {exc}")
            continue

        if not isinstance(data, list):
            errors.append(f"[{filename}] Top-level JSON must be an array, got {type(data).__name__}")
            continue

        count = len(data)
        counts[filename] = count
        grand_total += count

        if count < min_count:
            errors.append(f"[{filename}] Count {count} is below minimum {min_count}")
        if max_count is not None and count > max_count:
            errors.append(f"[{filename}] Count {count} exceeds maximum {max_count}")

        seen_t4_pairs: dict[tuple[str, str], str] = {}
        seen_t7_pairs: dict[tuple[str, str], str] = {}
        seen_gap_tpl: dict[tuple[str, str], str] = {}
        seen_gap_full: dict[tuple[str, str], str] = {}

        t7_golden_hits: dict[str, int] = {norm: 0 for norm, _ in GOLDEN_TASK7_PAIRS}
        t4_golden_found: set[str] = set()

        for i, card in enumerate(data):
            loc = f"[{filename}#{i}]"
            if not isinstance(card, dict):
                errors.append(f"{loc} Card must be a JSON object")
                continue

            card_id = card.get("id")
            if not isinstance(card_id, str) or not card_id.strip():
                errors.append(f"{loc} Missing or empty string 'id'")
                card_id = f"UNKNOWN_{i}"
            else:
                loc = f"[{filename}:{card_id}]"
                if card_id in seen_ids:
                    errors.append(f"{loc} Duplicate global id (already in {seen_ids[card_id]})")
                else:
                    seen_ids[card_id] = filename

            task = card.get("task")
            if task != expected_task or isinstance(task, bool):
                errors.append(f"{loc} Invalid 'task': expected {expected_task}, got {task!r}")

            kind = card.get("kind")
            if kind != expected_kind:
                errors.append(f"{loc} Invalid 'kind': expected {expected_kind!r}, got {kind!r}")

            rule = card.get("rule")
            if not isinstance(rule, str) or not rule.strip():
                errors.append(f"{loc} Missing or empty string 'rule'")

            # --- Task 4: StressCard ---
            if expected_task == 4:
                word = card.get("word")
                stress_idx = card.get("stressIndex")
                reveal_word = card.get("revealWord")
                ctx = card.get("context")

                if not isinstance(word, str) or not word:
                    errors.append(f"{loc} Missing or empty 'word'")
                    continue

                if word != word.lower():
                    errors.append(f"{loc} 'word' must be lowercase: {word!r}")
                if "ё" in word:
                    errors.append(f"{loc} 'word' must not contain 'ё': {word!r}")
                if not CYRILLIC_WORD_RE.match(word):
                    errors.append(f"{loc} 'word' contains invalid characters (only Cyrillic lowercase + hyphen allowed): {word!r}")

                vowels_in_word = [ch for ch in word if ch in VOWELS]
                if len(vowels_in_word) < 2:
                    errors.append(f"{loc} 'word' must have at least 2 vowels: {word!r}")

                if not isinstance(stress_idx, int) or isinstance(stress_idx, bool):
                    errors.append(f"{loc} 'stressIndex' must be an integer: {stress_idx!r}")
                elif not (0 <= stress_idx < len(word)):
                    errors.append(f"{loc} 'stressIndex' {stress_idx} out of range for {word!r} (len={len(word)})")
                elif word[stress_idx] not in VOWELS:
                    errors.append(f"{loc} word[{stress_idx}]={word[stress_idx]!r} is not a vowel in {word!r}")

                if reveal_word is not None:
                    if not isinstance(reveal_word, str):
                        errors.append(f"{loc} 'revealWord' must be a string: {reveal_word!r}")
                    else:
                        if len(reveal_word) != len(word):
                            errors.append(f"{loc} 'revealWord' length {len(reveal_word)} != 'word' length {len(word)} ({reveal_word!r} vs {word!r})")
                        if reveal_word.replace("ё", "е") != word:
                            errors.append(f"{loc} 'revealWord'.replace('ё','е') != 'word' ({reveal_word!r} vs {word!r})")

                if word in EXCLUDED_TASK4_WORDS:
                    errors.append(f"{loc} Excluded obsolete FIPI word: {word!r}")

                # Golden stress cross-check
                if word in GOLDEN_STRESSES:
                    t4_golden_found.add(word)
                    exp_idx, exp_yo = GOLDEN_STRESSES[word]
                    if stress_idx != exp_idx:
                        marked_actual = (
                            word[:stress_idx] + word[stress_idx].upper() + word[stress_idx + 1:]
                            if isinstance(stress_idx, int) and 0 <= stress_idx < len(word)
                            else str(stress_idx)
                        )
                        marked_exp = word[:exp_idx] + ("Ё" if exp_yo else word[exp_idx].upper()) + word[exp_idx + 1:]
                        errors.append(f"{loc} Golden stress mismatch for {word!r}: got {marked_actual} (idx {stress_idx}), expected {marked_exp} (idx {exp_idx})")
                    if exp_yo:
                        if not isinstance(reveal_word, str) or reveal_word[exp_idx] != "ё":
                            errors.append(f"{loc} Expected revealWord with 'ё' at index {exp_idx} for {word!r}, got {reveal_word!r}")

                # Duplicate check: (word, context)
                key = (word, _norm_ctx(ctx))
                if key in seen_t4_pairs:
                    errors.append(f"{loc} Duplicate (word, context) {key!r} (already in {seen_t4_pairs[key]})")
                else:
                    seen_t4_pairs[key] = card_id

            # --- Task 7: ChoiceCard ---
            elif expected_task == 7:
                options = card.get("options")
                correct_idx = card.get("correctIndex")

                if not isinstance(options, list) or len(options) != 2:
                    errors.append(f"{loc} 'options' must be a list of exactly 2 strings, got {options!r}")
                    continue

                if any(not isinstance(o, str) or not o.strip() for o in options):
                    errors.append(f"{loc} Options must be non-empty strings: {options!r}")
                    continue

                for opt in options:
                    if opt != opt.strip():
                        errors.append(f"{loc} Option has leading/trailing whitespace: {opt!r}")

                if _norm_opt(options[0]) == _norm_opt(options[1]):
                    errors.append(f"{loc} Options must be distinct: {options!r}")

                if correct_idx not in (0, 1) or isinstance(correct_idx, bool):
                    errors.append(f"{loc} 'correctIndex' must be 0 or 1, got {correct_idx!r}")
                    continue

                # Duplicate check: sorted normalized option pair
                pair = tuple(sorted((_norm_opt(options[0]), _norm_opt(options[1]))))
                if pair in seen_t7_pairs:
                    errors.append(f"{loc} Duplicate option pair {pair!r} (already in {seen_t7_pairs[pair]})")
                else:
                    seen_t7_pairs[pair] = card_id

                # Golden norms spot-check
                correct_opt = _norm_opt(options[correct_idx])
                wrong_opt = _norm_opt(options[1 - correct_idx])
                for norm_pat, wrong_pat in GOLDEN_TASK7_PAIRS:
                    # Use word-boundary matching so e.g. 'грузин' doesn't match 'грузинов'
                    norm_re = re.compile(rf"(?<!\w){re.escape(norm_pat)}(?!\w)")
                    wrong_re = re.compile(rf"(?<!\w){re.escape(wrong_pat)}(?!\w)")
                    if norm_re.search(correct_opt) and wrong_re.search(wrong_opt):
                        t7_golden_hits[norm_pat] += 1
                    elif wrong_re.search(correct_opt) and norm_re.search(wrong_opt):
                        errors.append(
                            f"{loc} Golden Task 7 norm reversed: marked {options[correct_idx]!r} correct over {options[1 - correct_idx]!r} (expected {norm_pat!r})"
                        )

            # --- Tasks 9–12: GapCard ---
            elif expected_task in (9, 10, 11, 12):
                template = card.get("template")
                full_word = card.get("fullWord")
                options = card.get("options")
                answer = card.get("answer")
                ctx = card.get("context")

                if not isinstance(template, str) or not template.strip():
                    errors.append(f"{loc} Missing or empty 'template'")
                    continue
                if template.count("..") != 1:
                    errors.append(f"{loc} 'template' must contain strictly ONE '..' placeholder: {template!r}")
                if not isinstance(full_word, str) or not full_word.strip():
                    errors.append(f"{loc} Missing or empty 'fullWord'")
                    continue

                if not isinstance(options, list) or not (2 <= len(options) <= 4):
                    errors.append(f"{loc} 'options' must have length 2..4, got {options!r}")
                    continue

                if any(not isinstance(o, str) or not o.strip() for o in options):
                    errors.append(f"{loc} All 'options' must be non-empty strings: {options!r}")
                    continue

                if len(set(options)) != len(options):
                    errors.append(f"{loc} Duplicate values in 'options': {options!r}")

                for opt in options:
                    if opt != opt.upper():
                        errors.append(f"{loc} Option must be uppercase: {opt!r} in {options!r}")

                if answer not in options:
                    errors.append(f"{loc} 'answer' {answer!r} not in 'options' {options!r}")
                elif template.count("..") == 1:
                    filled = template.replace("..", "" if answer == "—" else answer.lower())
                    if filled.lower() != full_word.lower():
                        errors.append(
                            f"{loc} Filled template {filled!r} != fullWord {full_word!r} (template={template!r}, answer={answer!r})"
                        )

                # Explicit linguistic check: подъячий -> подьячий
                if "подъяч" in full_word.lower():
                    errors.append(f"{loc} Spelling error: {full_word!r} should be spelled with 'ь' ('подьячий')")

                # Mandatory homophone context check
                tpl_lower = template.lower()
                for pat in MANDATORY_HOMOPHONE_PATTERNS:
                    # Avoid false positive: 'отв..рить' should not match 'сотв..рить' (-твар-/-твор-)
                    if pat == "отв..рить":
                        matched = tpl_lower.startswith(pat)
                    else:
                        matched = pat in tpl_lower
                    if matched:
                        if not isinstance(ctx, str) or not ctx.strip():
                            errors.append(
                                f"{loc} Missing mandatory 'context' for homophone template {template!r} (matched {pat!r})"
                            )
                        break

                # Duplicate checks: (template, context) and (fullWord, context)
                nctx = _norm_ctx(ctx)
                tpl_key = (tpl_lower.strip(), nctx)
                full_key = (full_word.lower().strip(), nctx)
                if tpl_key in seen_gap_tpl:
                    errors.append(f"{loc} Duplicate (template, context) {tpl_key!r} (already in {seen_gap_tpl[tpl_key]})")
                else:
                    seen_gap_tpl[tpl_key] = card_id

                if full_key in seen_gap_full:
                    errors.append(f"{loc} Duplicate (fullWord, context) {full_key!r} (already in {seen_gap_full[full_key]})")
                else:
                    seen_gap_full[full_key] = card_id

        if expected_task == 4:
            print(f"  [task4] Golden dictionary coverage: {len(t4_golden_found)}/{len(GOLDEN_STRESSES)} words matched")
            missing_golden = sorted(set(GOLDEN_STRESSES) - t4_golden_found)
            if missing_golden:
                warnings.append(f"[task4.json] Golden words not present in DB ({len(missing_golden)}): {', '.join(missing_golden)}")

        if expected_task == 7:
            found_norms = [k for k, v in t7_golden_hits.items() if v > 0]
            print(f"  [task7] Golden norms spot-check hits: {len(found_norms)}/{len(GOLDEN_TASK7_PAIRS)} pairs matched")

    if grand_total < MIN_GRAND_TOTAL:
        errors.append(f"Grand total {grand_total} is below minimum {MIN_GRAND_TOTAL}")

    print("\n=== Database Summary ===")
    for filename, *_ in FILES_SPEC:
        print(f"  {filename:12s}: {counts.get(filename, 0)}")
    print(f"  {'GRAND TOTAL':12s}: {grand_total}")
    print(f"  Errors      : {len(errors)}")
    print(f"  Warnings    : {len(warnings)}")

    if warnings:
        print("\n=== Warnings ===")
        for w in warnings:
            print(f"  WARN: {w}")

    if errors:
        print("\n=== Errors ===")
        for e in errors:
            print(f"  ERR : {e}")
        return 1

    print("\nPASS: All database checks succeeded.")
    return 0


if __name__ == "__main__":
    sys.exit(validate_all())
