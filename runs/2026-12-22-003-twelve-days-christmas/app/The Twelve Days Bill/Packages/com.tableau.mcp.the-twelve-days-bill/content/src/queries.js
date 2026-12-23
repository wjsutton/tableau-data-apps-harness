// Written from queries.json by the harness. Edit that file, not this one.
window.DATA_APP_QUERIES = {
 "datasource": {
  "luid": "01dedd62-2b36-4ac5-9ef2-5ef6e962f79a",
  "name": "twelve-days-christmas data",
  "dimensions": [
   "Day"
  ]
 },
 "queries": [
  {
   "name": "gifts",
   "fields": [
    {
     "fieldCaption": "Day",
     "sortDirection": "ASC",
     "sortPriority": 1
    },
    {
     "fieldCaption": "Gift Received"
    },
    {
     "fieldCaption": "2026 Estimated Value",
     "function": "SUM"
    }
   ],
   "expect": {
    "uniqueKey": [
     "Day"
    ],
    "minRows": 12,
    "maxRows": 12,
    "controlTotals": [
     "2026 Estimated Value"
    ]
   }
  }
 ]
};
