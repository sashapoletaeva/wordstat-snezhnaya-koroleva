"""Public search counts for Volna. Keep them separate from the five brand charts."""
import datetime as dt
import time
import urllib.error

PHRASES = [
    "что надеть +на корпоратив", "платье +на корпоратив",
    "что подарить маме +на новый год", "новогодние подарки",
    "+в чем встречать новый год", "платье +на новый год",
    "подарки +в последний момент", "подарки +с доставкой сегодня",
    "зимняя распродажа", "купить шубу", "купить пуховик",
    "платье +в офис", "женская дубленка", "снежная королева самовывоз",
    "скидки +на одежду", "распродажа одежды", "распродажа шуб",
    "распродажа пуховиков", "снежная королева скидки"
]

def winter_counts(fetch, previous, today):
    # Weekly counts are broad-match. No summing overlapping queries.
    end = today - dt.timedelta(days=today.weekday()+1)
    updated = {}
    for phrase in PHRASES:
        prior = previous.get(phrase, {})
        samples = dict(prior.get("weeks", {}))
        # Historical values are fetched once, refresh recent weeks with an overlap.
        if samples and prior.get("checked") == today.isoformat():
            updated[phrase] = prior
            continue
        start = dt.date(2023, 10, 30) if not samples else end - dt.timedelta(days=41)
        updated[phrase] = prior
        for attempt in range(2):
            try:
                points = fetch(phrase, "WEEKLY", start, end)
                valid = {d:v for d,v in points.items() if dt.date.fromisoformat(d).weekday()==0
                         and start <= dt.date.fromisoformat(d) <= end and v >= 0}
                if valid:
                    samples.update(valid)
                    updated[phrase] = {"weeks":samples, "checked":today.isoformat()}
                print("Winter weekly:", phrase, len(valid), max(valid,default="-"))
                break
            except urllib.error.HTTPError as ex:
                print("Winter weekly:", phrase, "HTTP", ex.code)
                if ex.code == 429: return {**previous, **updated}
                if ex.code < 500: break
            except (OSError,ValueError,KeyError) as ex:
                print("Winter weekly:", phrase, type(ex).__name__)
            time.sleep(2)
        time.sleep(0.35)
    return updated
