terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "3.9.1"
    }

    vercel = {
      source  = "vercel/vercel"
      version = "5.33.3"
    }
  }

  required_version = "~> 1.17"
}
