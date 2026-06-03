{{/*
Expand the name of the chart.
*/}}
{{- define "autocash.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name.
*/}}
{{- define "autocash.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Create chart name and version as used by the chart label.
*/}}
{{- define "autocash.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels
*/}}
{{- define "autocash.labels" -}}
helm.sh/chart: {{ include "autocash.chart" . }}
{{ include "autocash.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels
*/}}
{{- define "autocash.selectorLabels" -}}
app.kubernetes.io/name: {{ include "autocash.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
API selector labels
*/}}
{{- define "autocash.api.selectorLabels" -}}
app.kubernetes.io/name: {{ include "autocash.name" . }}-api
app.kubernetes.io/instance: {{ .Release.Name }}
app: api
{{- end }}

{{/*
Dashboard selector labels
*/}}
{{- define "autocash.dashboard.selectorLabels" -}}
app.kubernetes.io/name: {{ include "autocash.name" . }}-dashboard
app.kubernetes.io/instance: {{ .Release.Name }}
app: dashboard
{{- end }}
