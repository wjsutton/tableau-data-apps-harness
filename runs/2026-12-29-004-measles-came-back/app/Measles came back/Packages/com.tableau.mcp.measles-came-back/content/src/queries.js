// Written from queries.json by the harness. Edit that file, not this one.
window.DATA_APP_QUERIES = {
 "datasource": {
  "luid": "2fee53c8-6e62-4fb6-bfa9-ce64e02302b7",
  "name": "measles-came-back data",
  "dimensions": [
   "year"
  ]
 },
 "queries": [
  {
   "name": "cells",
   "fields": [
    {
     "fieldCaption": "country"
    },
    {
     "fieldCaption": "year"
    },
    {
     "fieldCaption": "case_count",
     "function": "SUM"
    },
    {
     "fieldCaption": "case_rate",
     "function": "MIN"
    }
   ],
   "filters": [
    {
     "field": {
      "fieldCaption": "year"
     },
     "filterType": "QUANTITATIVE_NUMERICAL",
     "quantitativeFilterType": "MIN",
     "min": 1928
    },
    {
     "field": {
      "fieldCaption": "country"
     },
     "filterType": "SET",
     "values": [
      "American Samoa",
      "Guam",
      "Northern Mariana Islands",
      "Puerto Rico",
      "Virgin Islands, U.S."
     ],
     "exclude": true
    }
   ],
   "expect": {
    "uniqueKey": [
     "country",
     "year"
    ],
    "controlTotals": [
     "case_count"
    ],
    "minRows": 4000,
    "maxRows": 5000
   }
  }
 ]
};
