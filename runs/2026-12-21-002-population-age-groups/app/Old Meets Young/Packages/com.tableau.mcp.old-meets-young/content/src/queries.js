// Written from queries.json by the harness. Edit that file, not this one.
window.DATA_APP_QUERIES = {
 "datasource": {
  "luid": "b69d6df8-3cd6-4518-9bb8-346af59bb58c",
  "name": "population-age-groups data",
  "dimensions": [
   "Year"
  ]
 },
 "queries": [
  {
   "name": "first",
   "fields": [
    {
     "fieldCaption": "Entity"
    },
    {
     "fieldCaption": "Code"
    },
    {
     "fieldCaption": "Year"
    },
    {
     "fieldCaption": "Ages 65+",
     "function": "SUM",
     "fieldAlias": "Over65"
    },
    {
     "fieldCaption": "Ages 25-64",
     "function": "SUM",
     "fieldAlias": "Age25to64"
    },
    {
     "fieldCaption": "Ages 15-24",
     "function": "SUM",
     "fieldAlias": "Age15to24"
    },
    {
     "fieldCaption": "Ages 5-14",
     "function": "SUM",
     "fieldAlias": "Age5to14"
    },
    {
     "fieldCaption": "Under-5s",
     "function": "SUM",
     "fieldAlias": "Under5"
    }
   ],
   "filters": [
    {
     "field": {
      "calculation": "IF [Year]=1950 OR [Year]=2023 OR [Entity]='World' OR [Entity]='Ecuador' THEN 1 ELSE 0 END"
     },
     "filterType": "QUANTITATIVE_NUMERICAL",
     "quantitativeFilterType": "MIN",
     "min": 1
    }
   ],
   "expect": {
    "uniqueKey": [
     "Entity",
     "Year"
    ],
    "minRows": 668,
    "maxRows": 668
   }
  },
  {
   "name": "quick",
   "fields": [
    {
     "fieldCaption": "Entity"
    },
    {
     "fieldCaption": "Year",
     "sortDirection": "ASC",
     "sortPriority": 1
    },
    {
     "fieldCaption": "Ages 65+",
     "function": "SUM",
     "fieldAlias": "Over65"
    },
    {
     "fieldCaption": "Under-5s",
     "function": "SUM",
     "fieldAlias": "Under5"
    },
    {
     "fieldCaption": "Total",
     "fieldAlias": "Total",
     "calculation": "SUM([Ages 65+]+[Ages 25-64]+[Ages 15-24]+[Ages 5-14]+[Under-5s])"
    }
   ],
   "filters": [
    {
     "field": {
      "fieldCaption": "Entity"
     },
     "filterType": "SET",
     "values": [
      "Japan",
      "Central African Republic",
      "United Kingdom",
      "United States"
     ]
    }
   ],
   "expect": {
    "uniqueKey": [
     "Entity",
     "Year"
    ],
    "minRows": 296,
    "maxRows": 296
   }
  },
  {
   "name": "crossed",
   "fields": [
    {
     "fieldCaption": "Year",
     "sortDirection": "ASC",
     "sortPriority": 1
    },
    {
     "fieldCaption": "Crossed",
     "fieldAlias": "Crossed",
     "calculation": "SUM(IF [Ages 65+] > [Under-5s] THEN 1 ELSE 0 END)"
    },
    {
     "fieldCaption": "Places",
     "fieldAlias": "Places",
     "calculation": "COUNT([Entity])"
    }
   ],
   "filters": [
    {
     "field": {
      "calculation": "IF ISNULL([Code]) OR [Code]='' OR ([Code]\u003c>'OWID_KOS' AND STARTSWITH([Code],'OWID_')) OR STARTSWITH([Code],'UN_') THEN 0 ELSE 1 END"
     },
     "filterType": "QUANTITATIVE_NUMERICAL",
     "quantitativeFilterType": "MIN",
     "min": 1
    }
   ],
   "expect": {
    "uniqueKey": [
     "Year"
    ],
    "minRows": 74,
    "maxRows": 74
   }
  },
  {
   "name": "allyears",
   "fields": [
    {
     "fieldCaption": "Entity"
    },
    {
     "fieldCaption": "Year"
    },
    {
     "fieldCaption": "Ages 65+",
     "function": "SUM",
     "fieldAlias": "Over65"
    },
    {
     "fieldCaption": "Under-5s",
     "function": "SUM",
     "fieldAlias": "Under5"
    },
    {
     "fieldCaption": "Total",
     "fieldAlias": "Total",
     "calculation": "SUM([Ages 65+]+[Ages 25-64]+[Ages 15-24]+[Ages 5-14]+[Under-5s])"
    }
   ],
   "filters": [
    {
     "field": {
      "calculation": "IF ISNULL([Code]) OR [Code]='' OR ([Code]\u003c>'OWID_KOS' AND STARTSWITH([Code],'OWID_')) OR STARTSWITH([Code],'UN_') THEN 0 ELSE 1 END"
     },
     "filterType": "QUANTITATIVE_NUMERICAL",
     "quantitativeFilterType": "MIN",
     "min": 1
    }
   ],
   "expect": {
    "uniqueKey": [
     "Entity",
     "Year"
    ],
    "minRows": 17000,
    "maxRows": 17600
   }
  }
 ]
};
