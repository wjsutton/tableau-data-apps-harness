// Written from queries.json by the harness. Edit that file, not this one.
window.DATA_APP_QUERIES = {
 "datasource": {
  "luid": "54aaf8ed-7010-4439-9228-aa62666ee0ec",
  "name": "clint-eastwood-career data",
  "dimensions": [
   "year",
   "age_turned_that_year",
   "critic_score_pct"
  ]
 },
 "queries": [
  {
   "name": "titles",
   "fields": [
    {
     "fieldCaption": "title"
    },
    {
     "fieldCaption": "year"
    },
    {
     "fieldCaption": "age_turned_that_year"
    },
    {
     "fieldCaption": "eastwood_role"
    },
    {
     "fieldCaption": "is_western"
    },
    {
     "fieldCaption": "dirty_harry_series"
    },
    {
     "fieldCaption": "critic_score_pct"
    },
    {
     "fieldCaption": "oscar_nominations",
     "function": "SUM"
    },
    {
     "fieldCaption": "oscar_wins",
     "function": "SUM"
    }
   ],
   "expect": {
    "uniqueKey": [
     "title"
    ],
    "maxRows": 77,
    "controlTotals": [
     "oscar_nominations",
     "oscar_wins"
    ]
   }
  }
 ]
};
