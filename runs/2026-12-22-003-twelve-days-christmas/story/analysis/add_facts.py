"""Adds the insight Facts to facts.json, with values from facts.py. Run once from anywhere."""
import io, json, os, runpy, contextlib

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    runpy.run_path("story/analysis/facts.py")
vals = json.loads(buf.getvalue().strip().splitlines()[-1])

usd = lambda x: "{:,.2f}".format(x)
W = "The repeat rule: the gift of day N is received 13 minus N times."
PB = "A set price divided by the number in it, not a quoted price for one."
C = {
 "F1": ("Receiving every gift every time the song gives it costs {} US dollars".format(usd(vals["F1"])), "USD", W),
 "F2": ("Over the twelve days you receive {} items, counting every repeat".format(vals["F2"]), "items", "Counts a pear tree and its partridge as one item."),
 "F3": ("The cost with every repeat is {} times the cost of one of each gift".format(vals["F3"]), "times", W),
 "F4": ("Counting every repeat, the swans cost {} US dollars".format(usd(vals["F4"])), "USD", "Six sets of seven swans."),
 "F5": ("Counting every repeat, the swans are {}% of the whole bill".format(vals["F5"]), "%", W),
 "F6": ("Counting every repeat, the lords cost {} US dollars".format(usd(vals["F6"])), "USD", "Three sets; the price of hiring performers."),
 "F7": ("One set of ten lords a-leaping is {} US dollars".format(usd(vals["F7"])), "USD", "The price of hiring performers."),
 "F8": ("The lords are {}% of the price of one of each gift".format(vals["F8"]), "%", None),
 "F9": ("One set of five golden rings is {} US dollars".format(usd(vals["F9"])), "USD", None),
 "F10": ("With one of each gift, the golden rings rank number {} of 12 by price".format(vals["F10"]), "rank", "1 is the dearest."),
 "F11": ("Counting every repeat, the golden rings rank number {} of 12 by cost".format(vals["F11"]), "rank", "1 is the dearest."),
 "F12": ("One swan works out at {} US dollars".format(usd(vals["F12"])), "USD", PB),
 "F13": ("One maid a-milking works out at {} US dollars".format(vals["F13"]), "USD", "An unskilled wage only, no cow or milk. " + PB),
 "F14": ("The gifts received on day 7 alone cost {} US dollars".format(usd(vals["F14"])), "USD", "All gifts from days 1 to 7, once each."),
 "F15": ("The gifts received on days 1 to 6 together cost {} US dollars".format(usd(vals["F15"])), "USD", W),
 "F16": ("You receive the partridge in a pear tree {} times".format(vals["F16"]), "times", W),
 "F17": ("The partridge's pear tree arrives each time, so you end up with {} pear trees".format(vals["F17"]), "pear trees", W),
 "F18": ("Counting every repeat, the maids cost {} US dollars".format(usd(vals["F18"])), "USD", "Five sets of eight."),
 "F19": ("The running bill after day 7 is {} US dollars".format(usd(vals["F19"])), "USD", W),
 "F20": ("The last three days make up {}% of the whole bill".format(vals["F20"]), "%", "Days 10, 11 and 12, each day's gifts including repeats."),
 "F21": ("With one of each gift, the drummers rank number {} of 12 by price".format(vals["F21"]), "rank", "1 is the dearest."),
 "F22": ("Counting every repeat, only {} of the other 11 gifts cost less than the drummers".format(vals["F22"]), "gifts", "The drummers arrive once."),
 "F23": ("Counting every repeat, the bird gifts cost {} US dollars".format(usd(vals["F23"])), "USD", "Days 1 to 4, 6 and 7, including the pear trees. The grouping is ours."),
 "F24": ("Counting every repeat, the gifts that are people cost {} US dollars".format(usd(vals["F24"])), "USD", "Days 8 to 12: maids, ladies, lords, pipers, drummers. The grouping is ours."),
 "F25": ("Counting every repeat, you receive {} birds".format(vals["F25"]), "birds", "Pear trees not counted as birds."),
 "F26": ("Counting every repeat, {} people turn up".format(vals["F26"]), "people", "Maids, ladies, lords, pipers and drummers."),
 "F27": ("Swans, lords and ladies make up {}% of the whole bill".format(vals["F27"]), "%", "The three dearest gifts counting every repeat."),
 "F28": ("With one of each, the five gifts that are people cost {} US dollars".format(usd(vals["F28"])), "USD", "The grouping is ours."),
 "F29": ("The most you receive of any one gift is {} items".format(vals["F29"]), "items", "Both geese and swans reach it."),
 "F30": ("One lord a-leaping works out at {} US dollars".format(usd(vals["F30"])), "USD", PB),
 "F31": ("One set of seven swans is {} US dollars".format(usd(vals["F31"])), "USD", None),
 "F32": ("Counting every repeat, the golden rings cost {} US dollars".format(usd(vals["F32"])), "USD", "Eight sets of five."),
 "F33": ("Counting every repeat, you receive {} golden rings".format(vals["F33"]), "rings", None),
 "F34": ("Counting every repeat, the partridge and pear tree cost {} US dollars".format(usd(vals["F34"])), "USD", None),
 "F35": ("The gifts received on day 1 cost {} US dollars".format(usd(vals["F35"])), "USD", None),
 "F36": ("The gifts received on day 12 cost {} US dollars, the same as one of each".format(usd(vals["F36"])), "USD", "This equals PNC's headline index."),
 "F37": ("Counting every repeat, the swans rank number {} of 12 by cost".format(vals["F37"]), "rank", "1 is the dearest."),
 "F38": ("With one of each gift, the lords rank number {} of 12 by price".format(vals["F38"]), "rank", "1 is the dearest."),
 "F39": ("With one of each gift, the swans rank number {} of 12 by price".format(vals["F39"]), "rank", "1 is the dearest."),
 "F40": ("One lady dancing works out at {} US dollars".format(usd(vals["F40"])), "USD", PB),
 "F41": ("The five gifts that are people are {}% of the price of one of each".format(vals["F41"]), "%", "The grouping is ours."),
 "F42": ("The five gifts that are people are {}% of the bill with every repeat".format(vals["F42"]), "%", "The grouping is ours."),
 "F43": ("On day 12 alone you receive {} items".format(vals["F43"]), "items", None),
 "F44": ("With one of each gift, the maids rank number {} of 12 by price, so they are the cheapest".format(vals["F44"]), "rank", "1 is the dearest."),
 "F45": ("One swan works out at {} times the price of one maid".format(vals["F45"]), "times", PB),
 "F46": ("One set of eight maids a-milking is {} US dollars".format(vals["F46"]), "USD", "Wages only."),
}
C["F47"] = ("One piper works out at {} US dollars, the middle of the price-per-item list".format(vals["F47"]), "USD", PB + " The middle falls between a piper and a drummer, 28 cents apart.")
C["F48"] = ("Counting every repeat, the bird gifts without the partridge and pear tree row cost {} US dollars".format(usd(vals["F48"])), "USD", "Days 2, 3, 4, 6 and 7.")
DROP = "F17 F18 F19 F25 F26 F28 F29 F30 F34 F35 F40 F41 F42 F43 F46".split()
doc = json.load(open("facts.json", encoding="utf-8"))
facts = [f for f in doc["facts"] if f["kind"] == "quality"]
for k, (claim, unit, caveat) in C.items():
    if k in DROP:
        continue
    facts.append({"id": k, "kind": "insight", "claim": claim, "value": vals[k], "unit": unit,
                  "check": None, "script": "story/analysis/facts.py", "caveat": caveat})
json.dump({"facts": facts}, open("facts.json", "w", encoding="utf-8"), indent=1)
print(len(facts), {k: vals[k] for k in ["F40", "F41", "F42", "F43", "F44", "F45"]})
